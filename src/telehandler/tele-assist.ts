import {overlaps,wrapAngle,type Solid} from '../plant/forklift-motion';
import {lineUp,type Rect,type Spot} from '../plant/platform-lift';
import {WayDriver,findWay,rollBy,type Leg,type Place,type Roller} from '../plant/way-finder';
import {LINE,type TeleShift} from './tele-shift';
import {PALLET,T9,forkPoint,liftFor,type TeleInput} from './tele-motion';
/** The crew on the telehandler: the same stick and levers the player has, one
 * thing at a time, from wherever it has been left. They find their own way round
 * what stands in the yard. Pure game maths, not operating guidance. */
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n)),STILL:TeleInput={throttle:0,steer:0,lift:0};
/** On the move it is one box from the back wheels to the tips of the forks. */
const TIPS=T9.pivotZ+T9.arm+T9.tip,BODY=(T9.long+TIPS)/2;
export const teleRect=(p:Place,gap=0):Rect=>({x:p.x+Math.sin(p.heading)*(TIPS-T9.long)/2,z:p.z+Math.cos(p.heading)*(TIPS-T9.long)/2,hx:T9.half+gap,hz:BODY+gap,yaw:p.heading});
/** Both axles steer, so it turns about a point near its middle: the same as one steered axle, much shorter. */
export const TELE_ROLLER:Roller={maxSteer:T9.maxSteer,wheelbase:T9.wheelbase/(1+T9.rearSteer),axle:T9.turnAt,turns:[-.66,-.33,0,.33,.66],step:.5,cell:.35,tall:T9.top,span:BODY+1.2,shape:teleRect,reach:1.1,ease:1.6,run:3.4,line:1.1,back:1.15,change:3.5};
/** Places looked at before the picture has to be drawn again, in milliseconds. */
const THINK=5;
export type TeleDoing='collect'|'carry'|'reach'|'back'|'park';
export type TeleOut={doing:TeleDoing;input:TeleInput;thinking:boolean;lost:boolean};
/** How far back from the pallet, and from the line, it lines itself up. */
const RUN_IN={pallet:5.9,line:5.2} as const,LANE:Spot={x:0,z:0,heading:0};
export class TeleAssist{
 private think:Generator<void,Leg[]|null,void>|null=null;private way:WayDriver|null=null;private for='';private tries=0;private lost=false;private lined='';private backing:number|null=null;private closer=false;private running='';private held=0;private pushed=false;private slack=0;private clear=0;private caught=0;private free=0;private up=false;
 constructor(/** longest it may think in one picture, in milliseconds */private readonly budget=THINK){}
 /** Steer on to a straight line through a place, facing the way it faces, in either gear. */
 private follow(s:TeleShift,to:{x:number;z:number;heading:number},dir:1|-1,speed:number):TeleInput{
  this.pushed=dir>0;const p=s.motion.pose,c=Math.cos(to.heading),n=Math.sin(to.heading),turn=wrapAngle(p.heading-to.heading),bx=p.x+Math.sin(p.heading)*T9.turnAt-to.x,bz=p.z+Math.cos(p.heading)*T9.turnAt-to.z,x=bx*c-bz*n,want=-dir*Math.sign(x)*Math.min(dir>0?1:.35,Math.atan2(Math.abs(x),dir>0?1.35:3));
  return {throttle:dir*speed,steer:clamp(dir*3*(turn-want),-1,1),lift:0};
 }
 /** Drives to a place by its own way; true once it is there. */
 private go(dt:number,s:TeleShift,key:string,to:Spot,solids:readonly Solid[],out:TeleOut,room={across:.18,along:.5,yaw:.06}):boolean{
  const p=s.motion.pose,e=lineUp(p,to);
  if(this.for!==key){this.for=key;this.think=this.way=null;this.tries=this.slack=this.clear=0;}
  if(!this.way&&Math.abs(e.across)<room.across&&Math.abs(e.along)<room.along&&Math.abs(e.yaw)<room.yaw)return true;
  const q={x:p.x,z:p.z,heading:p.heading,speed:p.speed,steer:p.steer*T9.maxSteer};
  // Nose up against something: roll clear first, the way there is room.
  if(this.clear>0){this.clear-=dt;out.input={...STILL,throttle:this.slack};return false;}
  if(!this.way){
   if(!s.motion.stopped)return false;const near=(g:Place)=>solids.filter(o=>(o.y0??0)<T9.top&&overlaps(teleRect(g,.02),{...o,yaw:o.yaw??0})).length;
   if(!this.think&&near(q)&&this.tries<5){this.tries++;this.slack=near(rollBy(q,-.8,0,TELE_ROLLER))<=near(rollBy(q,.8,0,TELE_ROLLER))?-.5:.5;this.clear=1.5;return false;}
   out.thinking=true;this.think??=findWay(TELE_ROLLER,q,to,solids,[.2,.1,.04][Math.min(2,this.tries)]);const until=performance.now()+this.budget;let r=this.think.next();while(!r.done&&performance.now()<until)r=this.think.next();if(!r.done)return false;
   this.think=null;if(!r.value){if(++this.tries>10)this.lost=true;return false;}this.way=new WayDriver(TELE_ROLLER,r.value);this.slack=0;
  }
  const w=this.way.input(q);out.input={...STILL,throttle:w.throttle,steer:w.steer};
  if(this.way.done){this.way=null;if(++this.tries>10)this.lost=true;return false;}
  this.slack=w.throttle&&Math.abs(p.speed)<.02?this.slack+dt:0;if(this.slack>2){/* nose or tail against something: come off it the other way first */this.way=null;if(++this.tries>10)this.lost=true;this.slack=w.throttle>0?-.5:.5;this.clear=1.3;}
  return false;
 }
 next(dt:number,s:TeleShift,t:{park:Spot;solids:readonly Solid[];/** it draws itself straight up the lane, as on the ticket */eased?:boolean}):TeleOut{
  const out=this.plan(dt,s,t),p=s.motion.pose;
  // The boom is caught on a pallet or the deck: ease the forks up, or down if that is no good, and try again.
  if(this.free>0){this.free-=dt;out.input={...STILL,lift:this.up?.5:-.5};return out;}
  this.caught=out.input.reach&&Math.abs(p.reachRate)<.004?this.caught+dt:0;if(this.caught>.7){this.caught=0;this.up=!this.up;this.free=this.up?.6:1;}
  return out;
 }
 private plan(dt:number,s:TeleShift,t:{park:Spot;solids:readonly Solid[];/** it draws itself straight up the lane, as on the ticket */eased?:boolean}):TeleOut{
  const m=s.motion,p=m.pose,c=s.c,out:TeleOut={doing:s.phase==='collect'?'collect':s.phase==='carry'?m.stowed&&p.reach<.02&&!this.closer?'carry':'reach':s.phase==='retract'?'back':'park',input:STILL,thinking:false,lost:this.lost};if(this.lost)return out;
  const box=(l:{x:number;z:number;yaw:number})=>({id:'load',x:l.x,z:l.z,hx:PALLET.hx,hz:PALLET.hz,yaw:l.yaw}),waiting=s.loads.filter(l=>l!==m.load).map(box),floor=[...t.solids.filter(o=>(o.y0??0)<T9.top),...waiting];
  // Pushing and going nowhere: back a little and take another look.
  this.held=this.running&&this.pushed&&Math.abs(p.speed)<.02?this.held+dt:0;this.pushed=false;if(this.held>1.2){this.held=0;this.running='';this.backing=2.2;}
  // Straight back a few metres, when it is not lined up.
  if(this.backing!==null){this.backing-=Math.abs(p.speed)*dt;if(this.backing<=0||m.against?.by==='drive')this.backing=null;else if(m.stowed){const to=s.phase==='collect'?s.job.yaw:0,free=s.phase!=='collect'||m.entry(s.job).inserted<-.1;/* straightens up as it comes back */out.input={...STILL,throttle:-.6,steer:free?clamp(-3*wrapAngle(p.heading-to),-.5,.5):0};return out;}}
  if(s.phase==='collect'){
   const l=s.job,e=m.entry(l),h=l.yaw,line={x:l.x-LINE*Math.cos(h),z:l.z+LINE*Math.sin(h),heading:h};if(e.engaged){out.input={...STILL,lift:m.stopped?.7:0};return out;}
   if(p.reach>.02){out.input={...STILL,reach:-1};return out;}if(p.lift>1&&!e.inside){if(e.inserted>-.1)this.backing=1.2;else out.input={...STILL,lift:clamp(-p.lift/3,-1,-.3)};return out;}
   const from=lineUp(p,line),/* the nearer it is, the truer it has to be to run straight in */room=Math.max(0,-e.inserted),easy=this.running==='pallet'?2:1,straight=Math.abs(from.across)<Math.min(.35,.06+.06*room)*easy&&Math.abs(from.yaw)<Math.min(.2,.04+.03*room)*easy&&from.along<0;
   if(this.running&&e.inserted>-.9&&!e.inside&&(Math.abs(e.across)>.09||Math.abs(e.yaw)>.045||e.inserted>.1)){this.backing=3.4;this.running='';return out;}
   if(this.lined!=='pallet'&&!straight){this.running='';if(this.go(dt,s,'pallet',{x:line.x-Math.sin(h)*RUN_IN.pallet,z:line.z-Math.cos(h)*RUN_IN.pallet,heading:h},floor,out))this.lined='pallet';out.lost=this.lost;return out;}
   this.lined='';this.for='';this.running='pallet';out.input={...this.follow(s,line,1,clamp((1.08-e.inserted)*.5,.18,.8)),...(e.inserted>-.15?{steer:0}:{})};return out;
  }
  if(s.phase==='carry'){
   const l=m.load!,past=s.past(),room=c.stop-p.z;
   if(p.reach<.02&&l.y<.12){out.input={...STILL,lift:.7};return out;}
   if(!this.closer&&p.reach<.02&&m.stowed){
    /* the tips as well as the wheels: nothing is swung through the cones */const easy=t.eased?2:this.running==='line'?1.6:1,straight=Math.abs(p.x)<.3*easy&&Math.abs(p.heading)<.15*easy&&Math.abs(p.x+Math.sin(p.heading)*TIPS)<.32*easy&&p.z<=c.stop+.1;
    if(this.lined!=='line'&&!straight){this.running='';if(this.go(dt,s,'line',{x:0,z:c.stop-RUN_IN.line,heading:0},floor.filter(o=>o.id!=='load'),out,/* near enough: the run up the lane takes the rest out, and another shunt would not */{across:t.eased?.55:.3,along:t.eased?1.2:.8,yaw:t.eased?.26:.13}))this.lined='line';out.lost=this.lost;return out;}
    this.lined='';this.for='';this.running='line';
    if(room>.06){
     if(room<.7&&Math.abs(s.aim())>.2){this.backing=3.4;return out;}
     const nose=l.z+PALLET.hz,over=liftFor(c.barrierTop+.17,0)+.6,tight=over>15.8,low=nose>c.barrier-1.1&&l.y<c.barrierTop+.03;
     if(low&&p.lift<(tight?15.4:over-.5)){out.input={...STILL,creep:tight,lift:tight?.5:clamp((over+1-p.lift)/4,.2,1)};return out;}
     if(!(low&&nose>c.barrier-.3)){out.input=this.follow(s,LANE,1,clamp(room*.6,.12,.9));return out;}
    }
   }
   out.doing='reach';if(p.reach>.985&&past<-.27)this.closer=true;
   if(this.closer){if(p.reach>.02)out.input={...STILL,reach:-1};else if(p.lift>17.3)out.input={...STILL,creep:true,lift:-.5};else this.closer=false;return out;}
   if(!m.stopped)return out;
   // Put down askew it would not be let down at all: back in, and come up to the line again.
   if(p.reach>=.02&&!(l.z+PALLET.hz>c.target-.67)&&Math.abs(s.aim())>.25){this.closer=true;return out;}
   if(p.reach<.02&&(Math.abs(s.aim())>.25||Math.abs(p.heading)>.12)){if(!m.stowed)out.input={...STILL,lift:-.6};else this.backing=3.4;return out;}
   const over=l.z+PALLET.hz>c.target-.67&&l.y>c.targetTop-.03;
   if(p.lift<s.clearance(true)-.2&&!over){out.input={...STILL,lift:clamp((s.clearance(true)+.4-p.lift)/2,.25,1)};return out;}
   if(Math.abs(past)>(p.reach>.985?.27:l.y<c.targetTop+.4?.26:.17)){out.input={...STILL,creep:Math.abs(past)<.8,reach:-Math.sign(past)*clamp(Math.abs(past)*1.2,.3,1)};return out;}
   out.input={...STILL,creep:l.y<c.targetTop+.25,lift:clamp(-(l.y-c.targetTop)*2.2,-1,-.4)};return out;
  }
  if(s.phase==='retract'){
   const e=m.entry(s.job);if(e.inserted>-.03){out.input={...STILL,reach:-.8};return out;}
   if(p.reach<.025){out.input=p.lift>17.5?{...STILL,lift:-.4}:this.follow(s,LANE,-1,.45);return out;}
   out.input=forkPoint(p,0,T9.tip).z+p.z>c.barrier-.3&&p.lift<s.clearance(false)-.2?{...STILL,lift:.8}:{...STILL,reach:-1};return out;
  }
  // Home: back from the barrier first, then boom right down, then to the box.
  if(p.reach>.02){out.input={...STILL,reach:-1};return out;}
  if(p.lift>.6){const on=forkPoint(p,0,T9.tip).z+p.z>c.barrier-.6&&Math.abs(p.x)<3;out.input=on&&m.stowed?{...STILL,throttle:-.5}:{...STILL,lift:-1};return out;}
  this.go(dt,s,'park',t.park,floor,out,{across:.3,along:.3,yaw:.14});out.lost=this.lost;return out;
 }
}

import {telehandlerUnsafeAttempt} from '../game/jim-reactions';
import {at,wrapAngle,type Solid} from '../plant/forklift-motion';
import {lineUp} from '../plant/platform-lift';
import {BARRIER_HALF,FOH_LOADS,FOH_PARK_Z,START_Z,type Phase,type TeleScenario} from './job';
import {PALLET,STOWED,T9,TeleMotion,forkHeight,forkPoint,liftFor,type Deck,type Load,type TeleEvent,type TeleInput} from './tele-motion';
/** One telehandler shift: what stands in the yard, what order the work goes in,
 * and what the driver is told. No rendering and no storage. */
/** Everything is laid out on the boom's own line, a little right of the machine's middle. */
export const LINE=T9.side;
/** How tall each load stands with its pallet. */
const HEIGHT={case:.78,rack:.84,trackway:.62,ballast:.71,mojo:.62,foh:.5} as const;
export const WAITING={x:-4.6,z:1.25} as const;
/** The far fence. The arena has its back wall there. */
export const yardEnd=(c:TeleScenario)=>c.surface==='arena'?12.88:14;
export const YARD={side:7.8,back:-9.7} as const;
/** Fictional FOH tower, tall enough for the boom head to pass under its roof. */
export const FOH={half:3.1,front:-.7,back:3.95,roof:6.9,post:3.04} as const;
export function siteSolids(c:TeleScenario):Solid[]{
 const end=yardEnd(c),mid=(YARD.back+end)/2,long=(end-YARD.back)/2,t=c.target,top=c.targetTop;
 const out:Solid[]=[{id:'fence',x:-YARD.side,z:mid,hx:.07,hz:long,y1:1.37},{id:'fence',x:YARD.side,z:mid,hx:.07,hz:long,y1:1.37},{id:'fence',x:0,z:YARD.back,hx:YARD.side,hz:.07,y1:1.37},{id:c.surface==='arena'?'wall':'fence',x:0,z:end,hx:YARD.side,hz:.07,y1:c.surface==='arena'?8:1.37},
  {id:'barrier',x:0,z:c.barrier,hx:1.52,hz:BARRIER_HALF+.025,y1:c.barrierTop}];
 for(const x of [-.96,.79])for(const z of [t-.46,t+.46])out.push({id:'guide',x,z,hx:.07,hz:.07,y0:top,y1:top+.155});
 if(c.surface==='foh'){
  const z0=t+FOH.front,z1=t+FOH.back,zm=(z0+z1)/2,hz=(z1-z0)/2;
  out.push({id:'tower',x:0,z:zm,hx:FOH.half,hz,y1:.13},{id:'platform',x:0,z:zm,hx:FOH.half,hz,y0:top-.2,y1:top},{id:'roof',x:0,z:zm,hx:3.35,hz:hz+.12,y0:FOH.roof-.55,y1:FOH.roof+.12});
  for(const x of [-FOH.post,FOH.post])for(const z of [z0,zm,z1])out.push({id:'tower',x,z,hx:.07,hz:.07,y1:FOH.roof});
  for(const s of [-1,1])out.push({id:'rail',x:s*2.12,z:z0,hx:.89,hz:.04,y0:top+.5,y1:top+.98},{id:'rail',x:s*1.2,z:z0,hx:.05,hz:.05,y0:top,y1:top+.92});
 }else out.push({id:'platform',x:0,z:t,hx:1.17,hz:.69,y1:top});
 if(c.cargo==='mojo')out.push({id:'stage',x:0,z:t+4.9,hx:4.65,hz:2.1,y1:4.2},{id:'crew',x:-1.7,z:t+.8,hx:.27,hz:.27,y1:1.75},{id:'crew',x:1.7,z:t+.8,hx:.27,hz:.27,y1:1.75},{id:'stage barrier',x:-3,z:t+.7,hx:.65,hz:.43,y1:1.27},{id:'stage barrier',x:3,z:t+.7,hx:.65,hz:.43,y1:1.27});
 return out;
}
const said:Record<string,string>={fence:'Keep the machine inside the yard. You are on the fence.',wall:'Keep the machine inside the yard. That is the wall.',tower:'Keep the chassis clear of the FOH tower.',roof:'Too high. The boom is on the roof. Lower it a touch.',rail:'That is the handrail. Come back a little and line up with the gap.',guide:'You have caught a corner guide. Raise it a touch and line up again.',crew:'Crew in the way. Bring the boom back.',stage:'That is the stage. Bring it back.','stage barrier':'That is the stage barrier. Bring it back.'};
/** Why the machine has stopped, in one short line. */
export function why(id:string,loaded:boolean,by:string,low:boolean):string{
 if(id==='barrier')return low?loaded?'Raise the pallet to clear the barrier.':'Raise the empty forks to clear the barrier.':by==='drive'?'Keep the chassis clear of the barrier. Use the boom to reach over.':'The boom is on the barrier. Raise it.';
 if(id==='platform')return by==='drive'?'Keep the chassis clear of the loading deck.':loaded?'The load is against the platform. Raise it over the edge.':'The forks are against the platform. Raise them a touch.';
 if(id==='load')return loaded?'The other pallet is in the way.':by==='lift'?'The pallet is in the way of the forks. Back out first.':'Not lined up with the slots. Back off and straighten up.';
 return said[id]??'Something is in the way. Back away from it.';
}
/** Something the caller shows, plays or records once. */
export type ShiftEvent=TeleEvent|{kind:'phase';phase:Phase};
export class TeleShift{
 readonly motion:TeleMotion;readonly solids:Solid[];readonly decks:Deck[];readonly loads:Load[];
 phase:Phase='collect';delivered=0;events:ShiftEvent[]=[];/** Reached over, hit or pushed something it should not have. */rough=false;
 /** Where it stood when the boom ran out of reach, until it has come closer. */
 private short:number|null=null;
 private note='';private noteTime=0;private from=new Map<number,{x:number;z:number;yaw:number}>();
 constructor(readonly c:TeleScenario){
  this.motion=new TeleMotion(c.startX??0,c.startZ??START_Z,c.startHeading??0);const foh=c.surface==='foh';if(foh)this.motion.maxLift=35;
  this.solids=siteSolids(c);const height=HEIGHT[foh?'foh':c.cargo];
  this.decks=[{id:'platform',label:'platform',x:0,z:c.target,hx:1.17,hz:.69,y:c.targetTop,why:l=>Math.abs(wrapAngle(l.yaw))>.2?'Square it up to the platform first.':null}];
  this.loads=[{id:'load-1',x:LINE+(c.loadX??0),z:c.pickup,y:.006,yaw:0,height}];if(foh)this.loads.push({id:'load-2',x:WAITING.x,z:c.pickup+WAITING.z,y:.006,yaw:0,height});
 }
 /** The load to deal with now. */
 get job():Load{return this.loads[Math.min(this.c.surface==='foh'?this.phase==='retract'||this.phase==='return'?Math.max(0,this.delivered-1):this.delivered:0,this.loads.length-1)];}
 get driving(){return this.phase!=='handover'&&this.phase!=='complete';}
 get message(){return this.noteTime>0?this.note:'';}
 say(t:string,s=3.2){this.note=t;this.noteTime=s;}
 private to(p:Phase){this.phase=p;this.events.push({kind:'phase',phase:p});}
 /** The machine and its forks are back past the pick-up mark. */
 get clearOfPickup(){return this.motion.pose.z+4.4<this.c.pickup;}
 step(dt:number,input:TeleInput){
  this.noteTime=Math.max(0,this.noteTime-dt);if(!this.driving)return;const m=this.motion;
  m.step(dt,input,this);
  if(m.refused){this.say(m.refused,2.4);if(telehandlerUnsafeAttempt(m.refused))this.rough=true;}
  else if(m.against){const a=m.against,edge=forkPoint(m.pose,T9.forkY-(m.load?PALLET.boards:T9.tine),T9.tip).y<this.c.barrierTop+.03;this.say(why(a.id,!!m.load,a.by,edge),2.4);}
  for(const e of m.events){
   this.events.push(e);
   if(e.kind==='bump'){if(e.id!=='load'&&e.id!=='guide')this.rough=true;}
   else if(e.kind==='pickup'){this.noteTime=0;if(this.phase==='collect')this.to('carry');}
   else if(e.on==='platform'){e.load.kept=true;this.delivered++;this.noteTime=0;this.to('retract');}
   else{this.say('It is down on the ground. Raise to take it again.',3);this.to('collect');}
  }
  m.events=[];const p=m.pose;
  if(this.phase!=='carry'||this.short!==null&&p.z>this.short+.15)this.short=null;else if(p.reach>.985&&this.past()<-.27)this.short=p.z;
  if(this.phase==='retract'&&p.reach<.025&&this.back){
   const foh=this.c.surface==='foh';this.noteTime=0;this.to(foh?'return':this.c.cargo==='mojo'?'handover':'complete');
  }
  if(this.phase==='return'&&this.parked){this.noteTime=0;this.to(this.delivered>=FOH_LOADS.length?'complete':'collect');}
 }
 /** The forks are back on the machine's own side of the barrier. */
 private get back(){const p=this.motion.pose;return forkPoint(p,T9.forkY,.85).z+p.z<this.c.barrier-.1;}
 /** Boom in and down, stopped, in the painted bay. */
 get parked(){const p=this.motion.pose;return Math.abs(p.z-FOH_PARK_Z)<.35&&Math.abs(p.x)<.4&&Math.abs(p.heading)<.18&&p.lift<4&&p.reach<.025&&this.motion.stopped;}
 confirm(){if(this.phase==='handover')this.to('complete');}
 /** How far a load carried straight ahead would come down to one side of the bay: + is to its left. */
 aim(){const p=this.motion.pose,l=this.motion.load,x=l?l.x+Math.sin(p.heading)*(this.c.target-l.z):0;return x-LINE;}
 /** Boom angle that takes the forks over the barrier, and a load over the platform edge as well, without touching either. */
 clearance(loaded:boolean){
  const p=this.motion.pose,c=this.c,l=this.motion.load,hinge=p.z+T9.pivotZ,head=forkPoint(p,0,0).z+p.z,under=T9.forkY-(loaded?PALLET.boards:T9.tine),front=l?l.z+PALLET.hz-head:T9.tip;
  const angle=(z:number,y:number)=>Math.atan2(y-under-T9.pivotY,Math.max(.8,z-hinge-front))*180/Math.PI;
  return Math.min(this.motion.maxLift,Math.max(angle(c.barrier-BARRIER_HALF,c.barrierTop+.1),loaded?angle(c.target-.69,c.targetTop+.12):-9));
 }
 /** Where the load would come down on the platform if the boom were lowered from here. The boom swings, so
  * it comes down further out than it hangs now. */
 private fall(){
  const p=this.motion.pose,l=this.motion.load!,arm=T9.arm+T9.slide*p.reach,down=Math.min(p.lift,liftFor(this.c.targetTop+PALLET.boards,p.reach)),d=arm*(Math.cos(down*Math.PI/180)-Math.cos(p.lift*Math.PI/180));
  return {x:l.x+Math.sin(p.heading)*d,z:l.z+Math.cos(p.heading)*d};
 }
 /** How far past the middle of the bay that is; - is short of it. */
 past(){return this.motion.load?this.fall().z-this.c.target:0;}
 /** Where to send the driver: a mark on the ground, or null when the boom is the work. */
 get mark():{x:number;z:number;text:string;away:number}|null{
  const p=this.motion.pose,c=this.c,to=(x:number,z:number,text:string,ahead:number)=>{const n=at(p,ahead?LINE:0,ahead);return {x,z,text,away:Math.hypot(x-n.x,z-n.z)};};
  if(this.phase==='collect'){const l=this.job;return this.motion.entry(l).inserted<-.5?to(l.x,l.z,'Pallet',T9.pivotZ+T9.arm+T9.tip+PALLET.hz):null;}
  if(this.phase==='carry')return this.motion.stowed&&p.z<c.stop-2.5?to(LINE,c.stop+T9.long,'Yellow line',T9.long):null;
  if(this.phase==='return'&&this.motion.stowed)return this.parked?null:to(0,FOH_PARK_Z,'Bay',0);
  return null;
 }
 guide():string{
  const m=this.motion,p=m.pose,c=this.c,low=forkHeight(p);
  if(this.phase==='collect'){
   const l=this.job,e=m.entry(l);if(p.reach>.1&&e.inserted<0)return 'Bring the boom in and down first.';
   if(e.engaged)return 'Forks are home. Raise to take the weight.';
   if(e.inserted<-1.4||Math.abs(e.across)>1.2)return 'Drive to the pallet and line the forks up with its slots.';
   if(!e.square)return e.inserted>-.35?'Not square yet. Back off and straighten up.':Math.abs(e.yaw)>.13?'Straighten up, square to the pallet.':'The pallet is a bit to the '+(e.across>0?'left.':'right.');
   if(low>.32)return 'Lower the forks to the ground.';
   return e.inserted>.2?'Keep going, right under it.':'Lined up. Drive straight in.';
  }
  if(this.phase==='carry'){
   const l=m.load!,nose=l.z+PALLET.hz,off=this.aim();
   if(this.short!==null)return p.reach>STOWED.reach?'The boom is right out. Bring it in, then drive a bit closer.':p.lift>STOWED.lift?'Lower the boom a little so it can drive.':nose>c.barrier-.95&&l.y<c.barrierTop+.05?'Raise it over the barrier as you come up.':'Now drive a bit closer.';
   if(m.stowed&&p.reach<.02){
    if(Math.abs(p.heading)>.5||p.z>c.barrier)return 'Bring it round to the yellow lane.';
    if(p.z>c.barrier-T9.long-1.1&&nose>c.barrier-1.2||p.z>=c.stop-.5){
     if(Math.abs(off)>.3||Math.abs(p.heading)>.1)return 'Not lined up with the blue bay. Back off and straighten up.';
    }else{if(nose>c.barrier-.95&&l.y<c.barrierTop+.05)return 'Raise it over the barrier as you come up.';return 'Carry it up to the yellow line.';}
   }
   const over=nose>c.target-.67&&l.y>c.targetTop-.03,at0=this.past(),slack=l.y<c.targetTop+.35||p.reach>.985?.27:.17;
   if(!over&&p.lift<this.clearance(true)-.4)return 'Raise the boom, up over the barrier and the platform.';
   if(at0<-slack)return 'Extend the boom out over the blue bay.';if(at0>slack)return 'A bit too far. Bring the boom back.';
   return c.surface==='foh'?'Over the upper bay. Lower it down gently.':'Over the bay. Lower it down gently.';
  }
  if(this.phase==='retract'){
   const l=this.job,e=m.entry(l);if(e.inserted>-.02)return 'It is down. Bring the boom back, straight out.';
   if(p.reach<.025&&!this.back)return p.lift>STOWED.lift?'Boom is in. Lower it a little so it can drive.':'Boom is in. Reverse until the forks are clear of the barrier.';
   return forkPoint(p,0,T9.tip).z+p.z>c.barrier-BARRIER_HALF&&p.lift<this.clearance(false)-.4?'Raise the empty forks over the barrier, then retract.':'Clear. Retract the boom all the way in.';
  }
  if(this.phase==='return'){if(!m.stowed)return 'Lower the boom before you drive.';const e=lineUp(p,{x:0,z:FOH_PARK_Z,heading:0}),last=this.delivered>=FOH_LOADS.length;
   if(Math.abs(e.along)<.35&&Math.abs(e.across)<.4)return p.lift>=4||p.reach>.02?'In the bay. Boom right down.':'Stop there.';
   return e.along>0?'Reverse to the painted bay'+(last?' to finish.':' for the lighting case.'):'Forward a little, into the bay.';}
  return this.phase==='handover'?'Both receiving crew are ready.':'';
 }
 /** Where the load would come down now, and whether it may stay there. */
 landing():{x:number;z:number;y:number;yaw:number;ok:boolean}|null{
  const held=this.motion.load;if(!held)return null;const l=held.y>this.c.targetTop?{...held,...this.fall()}:held,d=this.decks[0],c=Math.abs(Math.cos(l.yaw)),s=Math.abs(Math.sin(l.yaw)),ex=PALLET.hx*c+PALLET.hz*s,ez=PALLET.hx*s+PALLET.hz*c,dx=Math.abs(l.x-d.x),dz=Math.abs(l.z-d.z);
  if(dx<d.hx+ex&&dz<d.hz+ez&&l.y>d.y-.05)return {x:l.x,z:l.z,y:d.y,yaw:l.yaw,ok:dx+ex<=d.hx+.06&&dz+ez<=d.hz+.06&&l.x-PALLET.hx>-.9&&l.x+PALLET.hx<.73};
  if(Math.abs(held.z-this.c.barrier)<BARRIER_HALF+ez&&Math.abs(held.x)<1.52+ex)return {x:held.x,z:held.z,y:this.c.barrierTop,yaw:l.yaw,ok:false};
  return {x:held.x,z:held.z,y:.012,yaw:l.yaw,ok:false};
 }
 /** The next waiting pallet is brought to the mark, once the machine is out of its way. `u` runs 0 to 1. */
 bring(u:number){if(this.loads.length<2||this.delivered!==1||this.motion.load)return;const l=this.loads[1];l.x=WAITING.x+(LINE-WAITING.x)*u;l.z=this.c.pickup+WAITING.z*(1-u);}
 /** A delivered pallet is moved across the upper deck to its storage pad. */
 store(i:number,u:number){const l=this.loads[i];if(!this.from.has(i))this.from.set(i,{x:l.x,z:l.z,yaw:l.yaw});const f=this.from.get(i)!;l.x=f.x+((i?2:-2)-f.x)*u;l.z=f.z+(this.c.target+1.4-f.z)*u;l.yaw=f.yaw*(1-u);}
 /** Handy for tests and for the picture: the middle of the tines on the ground plan. */
 get forks(){const p=this.motion.pose,q=forkPoint(p,T9.forkY,.85);return {...at(p,T9.side,q.z),y:q.y};}
}

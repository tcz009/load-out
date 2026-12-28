import {proportionalDriveSpeed} from '../forklift/drive-input';
import {at,forward,overlaps,wrapAngle,type Solid,type Support} from '../plant/forklift-motion';
import {Contacts,near,type Part} from '../plant/platform-lift';
/** The 9 m telehandler as one moving machine. Pure game maths in metres, with
 * no rendering and no storage; it is not operating guidance.
 *
 * Heading 0 faces +Z and +PI/2 faces +X. Both axles steer, so it turns about a
 * point near its middle. The boom hinges at the back, on the right, and the
 * forks hang from the end of it. */
/** Measured from the supplied T9 model. Fork figures are from the hinge at the boom head. */
export const T9={half:1.165,long:1.92,top:2.54,axle:1.39,turnAt:-.404,wheelbase:2.78,wheel:.53,maxSteer:.66,rearSteer:.55,side:-.16,pivotY:1.74,pivotZ:-1.39,arm:3.54,slide:4.652,
 forkY:-1.485,tine:.065,heel:.3,tip:1.44,tineAt:.345,tineHalf:.058,
 forward:2.5,reverse:1.7,loadedForward:1.7,loadedReverse:1.25,creepForward:.65,creepReverse:.55,accel:1.35,loadedAccel:1,brake:2.9,steerRate:2.4,
 lowest:-2.62,lift:11,liftAccel:26,reach:.22,reachAccel:.5,tiltBack:.2,tiltForward:.13,tiltSpeed:.17,level:.012} as const;
/** The machine only travels with the boom in and low. The job has always worked this way. */
export const STOWED={reach:.035,lift:18} as const;
/** Pallets in this job: boards on three bearers, with two open slots for the tines. */
export const PALLET={hx:.48,hz:.42,boards:.096,bearers:[[0,.065],[-.462,.018],[.462,.018]],home:.8,/** as far as the tines go in: the heels are there */full:1.14} as const;
export type TelePose={x:number;z:number;heading:number;speed:number;/** -1 to 1, + to the machine's right */steer:number;/** wheel turn */roll:number;/** boom angle in degrees */lift:number;/** boom reach, 0 in to 1 out */reach:number;/** forks, + tips up */tilt:number;liftRate:number;reachRate:number};
export type TeleInput={throttle:number;steer:number;lift:number;reach?:number;tilt?:number;creep?:boolean};
export type Load={id:string;x:number;z:number;/** underside */y:number;yaw:number;height:number;pitch?:number;/** handed over: the forks may leave but not lift it again */kept?:boolean};
export type Mover='drive'|'lift'|'reach'|'tilt';
export type TeleEvent={kind:'bump';id:string;hit:number;by:Mover}|{kind:'pickup';load:Load}|{kind:'drop';load:Load;on:string};
/** A place a load can stand. `why` refuses a set-down that lands but should not stay. */
export type Deck=Support&{why?(l:Load):string|null};
export type TeleWorld={solids:readonly Solid[];decks:readonly Deck[];loads:readonly Load[]};
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n)),RAD=Math.PI/180;
/** A point fixed to the forks: height above the ground, and metres ahead of the machine's middle. */
export function forkPoint(p:{lift:number;reach:number;tilt:number},dy:number,dz:number){
 const a=p.lift*RAD,arm=T9.arm+T9.slide*p.reach,c=Math.cos(p.tilt),s=Math.sin(p.tilt);
 return {y:T9.pivotY+arm*Math.sin(a)+dy*c+dz*s,z:T9.pivotZ+arm*Math.cos(a)+dz*c-dy*s};
}
/** Height of the top of the tines at the heel. */
export const forkHeight=(p:{lift:number;reach:number;tilt:number})=>forkPoint(p,T9.forkY,T9.heel).y;
/** Boom angle that puts level tines at a height, for the reach it has. */
export const liftFor=(y:number,reach:number)=>Math.asin(clamp((y-T9.pivotY-T9.forkY)/(T9.arm+T9.slide*reach),-1,1))/RAD;
/** Boards, bearers and whatever stands on them. `easy` leaves the bearers out. */
export function loadSolids(l:Load,easy=false):Solid[]{
 const c=Math.cos(l.yaw),s=Math.sin(l.yaw),out:Solid[]=[{id:'load',x:l.x,z:l.z,hx:PALLET.hx,hz:PALLET.hz,yaw:l.yaw,y0:l.y+PALLET.boards+.012,y1:l.y+l.height}];
 if(!easy)for(const [x,hx] of PALLET.bearers)out.push({id:'load',x:l.x+x*c,z:l.z-x*s,hx,hz:PALLET.hz,yaw:l.yaw,y0:l.y+.004,y1:l.y+PALLET.boards});
 return out;
}
export class TeleMotion{
 pose:TelePose;
 /** What is on the forks. */
 load:Load|null=null;
 /** What happened since the caller last cleared it. */
 events:TeleEvent[]=[];
 /** What is stopping a lever the player is pushing now, or null. */
 against:{id:string;by:Mover}|null=null;
 /** Why a lever is doing nothing, where nothing solid is in the way. */
 refused='';
 private hold={x:0,dy:0,dz:0,yaw:0};private contacts=new Contacts();
 constructor(x:number,z:number,heading:number){this.pose={x,z,heading,speed:0,steer:0,roll:0,lift:0,reach:0,tilt:0,liftRate:0,reachRate:0};}
 get stowed(){return this.pose.reach<=STOWED.reach&&this.pose.lift<=STOWED.lift;}
 get stopped(){return Math.abs(this.pose.speed)<.03;}
 /** The boom is on the move. */
 get working(){return Math.abs(this.pose.liftRate)>.3||Math.abs(this.pose.reachRate)>.006;}
 /** Where the load on the forks is, for a pose. */
 carried(p:TelePose=this.pose):Load{const h=this.hold,q=forkPoint(p,h.dy,h.dz),c=at(p,h.x,q.z);return {...this.load!,x:c.x,z:c.z,y:q.y,yaw:p.heading+h.yaw,pitch:p.tilt};}
 /** Everything on the machine that can touch something. */
 parts(p:TelePose=this.pose):Part[]{
  const out:Part[]=[{rect:{x:p.x,z:p.z,hx:T9.half,hz:T9.long,yaw:p.heading},top:T9.top}],a=p.lift*RAD,arm=T9.arm+T9.slide*p.reach;
  const piece=(x:number,hx:number,y0:number,y1:number,z0:number,z1:number)=>out.push({rect:{...at(p,x,(z0+z1)/2),hx,hz:(z1-z0)/2,yaw:p.heading},bottom:y0,top:y1});
  // The boom slopes, so it goes in short lengths, each at its own height.
  const n=p.reach>.3?8:5;for(let i=0;i<n;i++){const u=arm*i/n,v=arm*(i+1)/n,y0=T9.pivotY+u*Math.sin(a),y1=T9.pivotY+v*Math.sin(a);piece(T9.side,.25,Math.min(y0,y1)-.24,Math.max(y0,y1)+.24,T9.pivotZ+u*Math.cos(a),T9.pivotZ+v*Math.cos(a));}
  const hung=(x:number,hx:number,d0:number,d1:number,f0:number,f1:number,cuts:number)=>{for(let i=0;i<cuts;i++){const z0=f0+(f1-f0)*i/cuts,z1=f0+(f1-f0)*(i+1)/cuts,q=[forkPoint(p,d0,z0),forkPoint(p,d0,z1),forkPoint(p,d1,z0),forkPoint(p,d1,z1)];piece(x,hx,Math.min(...q.map(o=>o.y)),Math.max(...q.map(o=>o.y)),Math.min(...q.map(o=>o.z)),Math.max(...q.map(o=>o.z)));}};
  hung(T9.side,.59,-1.45,.11,-.1,.22,1);
  const cuts=p.tilt?4:1;for(const s of [-1,1])hung(T9.side+s*T9.tineAt,T9.tineHalf,T9.forkY-T9.tine,T9.forkY,T9.heel-.02,T9.tip,cuts);
  if(this.load){const h=this.hold,turn=Math.abs(Math.sin(h.yaw));hung(h.x,PALLET.hx+turn*PALLET.hz,h.dy,h.dy+this.load.height,h.dz-PALLET.hz-turn*.06,h.dz+PALLET.hz+turn*.06,p.tilt?2:1);}
  return out;
 }
 /** Lowest point of the load, or of the bare tines. */
 private lowest(p:TelePose){const h=this.hold,[dy,a,b]=this.load?[h.dy,h.dz-PALLET.hz,h.dz+PALLET.hz]:[T9.forkY-T9.tine,T9.heel,T9.tip];return Math.min(forkPoint(p,dy,a).y,forkPoint(p,dy,b).y);}
 /** How the forks stand against a pallet's slots. `across` is + when it is to the machine's left. */
 entry(l:Load,p:TelePose=this.pose){
  const f=forward(p.heading),dx=l.x-p.x,dz=l.z-p.z,along=dx*f.x+dz*f.z,across=dx*f.z-dz*f.x-T9.side;let yaw=wrapAngle(l.yaw-p.heading);if(Math.abs(yaw)>Math.PI/2)yaw=wrapAngle(yaw-Math.PI);
  const tip=forkPoint(p,T9.forkY,T9.tip),inserted=tip.z-(along-PALLET.hz),level=forkHeight(p)-(l.y+PALLET.boards),square=Math.abs(across)<.13&&Math.abs(yaw)<.13;
  return {across,yaw,inserted,level,square,inside:square&&inserted>.01&&level<.02&&level>-.12,engaged:Math.abs(across)<.045&&Math.abs(yaw)<.06&&inserted>PALLET.home&&level<.02&&level>-.12};
 }
 /** Highest thing under a load, and why it cannot stay there if it cannot. */
 private under(l:Load,decks:readonly Deck[]):{y:number;id:string;why:string|null}{
  let best={y:.006,id:'ground',why:null as string|null};const r={x:l.x,z:l.z,hx:PALLET.hx,hz:PALLET.hz,yaw:l.yaw};
  for(const d of decks){if(l.y<d.y-.06||d.y<best.y||!overlaps(r,{x:d.x,z:d.z,hx:d.hx,hz:d.hz,yaw:d.yaw??0}))continue;
   const c=Math.abs(Math.cos(l.yaw)),s=Math.abs(Math.sin(l.yaw)),ex=PALLET.hx*c+PALLET.hz*s,ez=PALLET.hx*s+PALLET.hz*c,on=Math.abs(l.x-d.x)+ex<=d.hx+.06&&Math.abs(l.z-d.z)+ez<=d.hz+.06;best={y:d.y,id:d.id,why:on?d.why?.(l)??null:'Part of the load is off the '+d.label+'. Lift it and move it over.'};}
  return best;
 }
 private tell(id:string,by:Mover,hit:number){this.against={id,by};if(this.contacts.fresh(id))this.events.push({kind:'bump',id,hit,by});}
 step(dt:number,input:TeleInput,w:TeleWorld){
  if(!(dt>0))return;const p=this.pose,throttle=clamp(input.throttle,-1,1),lever=clamp(input.lift,-1,1),reach=clamp(input.reach??0,-1,1),creep=!!input.creep;this.against=null;this.refused='';
  // The pallet the forks are nearest to. Close to square, its bearers let the tines in and it shuffles into line.
  let near1:Load|null=null,best=3.4;if(!this.load)for(const l of w.loads){const d=Math.abs(this.entry(l).inserted-.5)+Math.abs(this.entry(l).across);if(d<best&&Math.abs(l.y-forkHeight(p))<2){best=d;near1=l;}}
  const lead=near1?this.entry(near1):null,easy=!!lead?.square;
  const solids=[...w.solids];for(const l of w.loads)if(l.id!==this.load?.id)solids.push(...loadSolids(l,easy&&l===near1));
  const stops=(next:TelePose)=>this.contacts.stops(this.parts(p),this.parts(next),solids);
  // ---- Wheels
  const out=!this.stowed;if(out&&Math.abs(throttle)>.15)this.refused=p.reach>STOWED.reach?'Retract the boom and lower it before driving.':'Lower the boom before driving.';
  p.steer+=clamp(clamp(input.steer,-1,1)-p.steer,-T9.steerRate*dt,T9.steerRate*dt);
  const [fwd,rev]=creep?[T9.creepForward,T9.creepReverse]:this.load?[T9.loadedForward,T9.loadedReverse]:[T9.forward,T9.reverse],slow=T9.brake*dt;
  p.speed=proportionalDriveSpeed(p.speed,out?0:throttle,dt,this.load?T9.loadedAccel:T9.accel,T9.brake,Math.max(fwd,Math.abs(p.speed)-slow),Math.max(rev,Math.abs(p.speed)-slow),creep||out);
  if(Math.abs(p.speed)>1e-4){
   const front=p.steer*T9.maxSteer,bend=(Math.tan(front)+Math.tan(front*T9.rearSteer))/T9.wheelbase*(lead?.inside?.3:1),go=p.speed*dt,h=p.heading-go*bend,m=forward((h+p.heading)/2),c=at(p,0,T9.turnAt),f=forward(h);
   const next={...p,heading:wrapAngle(h),x:c.x+m.x*go-f.x*T9.turnAt,z:c.z+m.z*go-f.z*T9.turnAt},home=go>0&&lead?.engaged&&this.entry(near1!,next).inserted>PALLET.full,id=home?null:stops(next);
   if(home)p.speed=0;
   else if(id){const hit=Math.abs(p.speed);p.speed=0;
    // The heels meeting the pallet they came for is the end of the run, not a knock.
    if(id==='load'&&lead?.engaged)this.contacts.fresh(id);else this.tell(id,'drive',hit);}
   else{Object.assign(p,next);p.roll+=go/T9.wheel;if(near1&&lead?.inside&&!near1.kept)this.shuffle(near1,Math.abs(go));}
  }
  // ---- Boom out and in
  const room=reach>0?1-p.reach:p.reach,pull=reach*T9.reach*(creep?.4:1)*(this.load?.85:1)*clamp(room/.05,.22,1);
  p.reachRate+=clamp(pull-p.reachRate,-T9.reachAccel*(reach?1:2)*dt,T9.reachAccel*(reach?1:2)*dt);
  if(Math.abs(p.reachRate)>1e-5){
   const next={...p,reach:clamp(p.reach+p.reachRate*dt,0,1)};
   // Inside a pallet the boom keeps its height as it slides, or the tines would bind on the boards.
   // It keeps doing so on the way out until the tips are off the platform too.
   if((lead?.inside||lead?.square&&near1!.kept&&reach<=0&&lead.inserted>-.65&&lead.inserted<1.2&&Math.abs(lead.level)<.12&&!lever)&&!p.tilt)next.lift=clamp(liftFor(forkHeight(p),next.reach),T9.lowest,this.maxLift);
   const floor=this.load?.006:.012,low=this.lowest(next);if(low<floor&&low<this.lowest(p))next.lift+=Math.asin(clamp((floor-low)/(T9.arm+T9.slide*next.reach),0,1))/RAD;
   if(next.reach===p.reach||next.reach>p.reach&&lead?.engaged&&this.entry(near1!,next).inserted>PALLET.full)p.reachRate=0;
   else{const id=stops(next);if(id){const hit=Math.abs(p.reachRate)*T9.slide;p.reachRate=0;if(!(id==='load'&&lead?.engaged&&reach>0))this.tell(id,'reach',hit);}
    else{const run=Math.abs(next.reach-p.reach)*T9.slide;p.reach=next.reach;p.lift=next.lift;if(near1&&lead?.inside&&!near1.kept&&p.reachRate>0)this.shuffle(near1,run);}}
  }
  // ---- Forks
  let tilt=clamp(input.tilt??0,-1,1);if(!tilt&&p.tilt&&Math.abs(p.tilt)<.03)tilt=clamp(-p.tilt/(T9.tiltSpeed*dt),-.6,.6);
  if(tilt){const next={...p,tilt:clamp(p.tilt+tilt*T9.tiltSpeed*dt,-T9.tiltForward,T9.tiltBack)};if(Math.abs(next.tilt)<1e-5)next.tilt=0;
   if(next.tilt!==p.tilt){const low=this.lowest(next);if(low<.006&&low<this.lowest(p))this.refused='Raise the boom a little before you tilt.';else{const id=stops(next);if(id)this.tell(id,'tilt',.1);else p.tilt=next.tilt;}}}
  // ---- Boom up and down
  let want=lever*T9.lift*(creep?.4:1)*(this.load?.85:1)*clamp((lever>0?this.maxLift-p.lift:p.lift-T9.lowest)/2.5,.2,1)/Math.sqrt(1+1.1*p.reach);
  // Hands off and lined up low in front of a pallet, the forks settle to the height of its slots.
  if(!lever&&!this.load&&near1&&!near1.kept&&lead&&Math.abs(lead.across)<.6&&Math.abs(lead.yaw)<.4&&lead.inserted>-2.4&&lead.inserted<PALLET.home&&!p.tilt&&Math.abs(lead.level+.008)<.3)want=clamp((liftFor(near1.y+PALLET.boards-.008,p.reach)-p.lift)*6,-4,4);
  p.liftRate+=clamp(want-p.liftRate,-T9.liftAccel*(want?1:2.4)*dt,T9.liftAccel*(want?1:2.4)*dt);
  if(Math.abs(p.liftRate)>1e-4)this.raise({...p,lift:clamp(p.lift+p.liftRate*dt,T9.lowest,this.maxLift)},near1,lead,stops,w);
  if(this.load)Object.assign(this.load,this.carried());
  this.contacts.settle(this.parts(p),solids);
 }
 /** Boom angle at the top of its travel; one job works higher than the rest. */
 maxLift=25;
 private raise(next:TelePose,l:Load|null,e:ReturnType<TeleMotion['entry']>|null,stops:(n:TelePose)=>string|null,w:TeleWorld){
  const p=this.pose;if(next.lift===p.lift){p.liftRate=0;return;}
  const up=next.lift>p.lift;
  if(this.load&&!up){
   const now=this.carried(),u=this.under(now,w.decks),low=this.lowest(next);
   if(low<=u.y+.002){
    if(u.why||p.tilt){this.refused=u.why??'Level the forks, then set it down.';p.liftRate=0;return;}
    // Weight off: it stands where it is, and the forks are free inside it.
    const at0=this.carried({...next,lift:liftFor(u.y-this.hold.dy+T9.forkY,next.reach)}),load=this.load;Object.assign(load,{x:at0.x,z:at0.z,y:u.y,yaw:wrapAngle(at0.yaw),pitch:0});this.load=null;p.lift=liftFor(u.y+PALLET.boards-.003,p.reach);p.liftRate=0;this.events.push({kind:'drop',load,on:u.id});return;
   }
  }
  if(!this.load){
   if(l&&e&&up&&e.inserted>0&&e.level<=.012&&forkHeight(next)>=l.y+PALLET.boards){
    if(l.kept){this.refused='Back the forks out from under the pallet first.';p.liftRate=0;return;}
    if(e.engaged&&Math.abs(p.tilt)<=T9.level){
     p.tilt=0;next.tilt=0;const a=p.lift*RAD,arm=T9.arm+T9.slide*p.reach,f=forward(p.heading),dx=l.x-p.x,dz=l.z-p.z;this.hold={x:dx*f.z-dz*f.x,dy:l.y-(T9.pivotY+arm*Math.sin(a)),dz:dx*f.x+dz*f.z-(T9.pivotZ+arm*Math.cos(a)),yaw:wrapAngle(l.yaw-p.heading)};this.load=l;p.lift=next.lift;this.events.push({kind:'pickup',load:l});return;
    }
    if(e.square){this.refused=Math.abs(p.tilt)>T9.level?'Level the forks before you lift.':'The forks are not fully under it. Drive in to the heels.';p.liftRate=0;return;}
   }
   if(!up&&this.lowest(next)<.01){p.liftRate=0;return;}
  }
  const id=stops(next);
  if(!id){p.lift=next.lift;return;}
  // The end of the boom swings back a little as it rises. Rubbing along something, it slides up it and does not jam.
  const reach=((T9.arm+T9.slide*p.reach)*Math.cos(p.lift*RAD)/Math.cos(next.lift*RAD)-T9.arm)/T9.slide;
  if(reach>=0&&reach<=1&&!stops({...next,reach})){p.lift=next.lift;p.reach=reach;return;}
  p.liftRate=0;if(!up&&!this.load&&(id==='load'||id==='platform'))return;// tines at rest on what is under them
  this.tell(id,'lift',.2);
 }
 /** The tines square the pallet up as they go in. */
 private shuffle(l:Load,run:number){const e=this.entry(l),f=forward(this.pose.heading),d=-clamp(e.across,-run*.7,run*.7);l.x+=f.z*d;l.z-=f.x*d;l.yaw=wrapAngle(l.yaw-clamp(e.yaw,-run*.7,run*.7));}
 /** Clear of everything, for putting a machine down. */
 clear(solids:readonly Solid[]){return !near(this.parts(),solids,0).size;}
}

import {proportionalDriveSpeed} from '../forklift/drive-input';
/** Shared manual counterbalance motion for the native F25 fleet model. Pure
 * game maths in metres: no rendering, no storage, not operating guidance.
 *
 * Heading 0 faces +Z and +PI/2 faces +X. The front (drive) axle is fixed and
 * the rear axle steers, so the tail swings out exactly as the model suggests. */
export type ForkPose={x:number;z:number;heading:number;speed:number;steer:number;roll:number;/** fork-top height above the ground */fork:number;/** mast tilt in radians, + leans it back with the tips up */tilt:number;/** carriage side-shift, towards the machine's left */shift:number};
/** `tilt` + leans the mast back; `shift` + slides the carriage to the machine's left. */
export type ForkInput={throttle:number;steer:number;lift:number;creep?:boolean;tilt?:number;shift?:number};
export type Solid={id:string;x:number;z:number;hx:number;hz:number;yaw?:number;y0?:number;y1?:number};
export type Support={id:string;x:number;z:number;hx:number;hz:number;yaw?:number;y:number;label:string};
export type StillagePose={x:number;z:number;y:number;yaw:number;/** lean while on tilted forks, about its own across axis; + lifts its +Z side */pitch?:number};
/** How the machine sits on whatever is under it: height of its own ground level, nose up, left side up. */
export type Lie={y:number;pitch:number;roll:number};
/** Ground that is not flat: a trailer with its ramps down, for one. `blocked`
 * names what stops a move from one place to the next, or null when it is clear. */
export type Terrain={rest(p:ForkPose):Lie;blocked(from:ForkPose,to:ForkPose):string|null};
const LEVEL:Lie={y:0,pitch:0,roll:0};
/** Measured from the supplied F25 and pit-dolly-empty GLBs. Forks enter along
 * carrier-local Z, through the dolly's two open fork channels at +/-.38. */
export const F25={frontAxle:.78,wheelbase:1.56,half:.70,rear:-1.15,face:1.525,tip:2.66,tineAt:.38,tineHalf:.042,sideShift:.1,tine:.065,restTop:.175,minTop:.06,maxTop:2.05,liftSpeed:.34,maxSteer:.62,forward:3,reverse:1.9,creepForward:.85,creepReverse:.7,accel:1.7,brake:3.6} as const;
/** How much a raised mast holds the machine back: 0 with the forks low, 1 up at a truck bed. It comes on bit by bit, so
 * the speed never jumps as the forks go past one height. */
export const raised=(fork:number)=>Math.max(0,Math.min(1,(fork-.75)/.55));
/** Where another machine on the same controls differs from the F25. Metres in
 * the same frame, with the front axle in the same place. `carriage` is for one
 * whose mast stands ahead of its body: half the width behind the fork heels. */
export type Chassis={rear:number;face:number;half:number;wheelbase:number;maxSteer:number;/** heel of the forks */heel:number;carriage?:number};
const F25_CHASSIS:Chassis={rear:F25.rear,face:F25.face,half:F25.half,wheelbase:F25.wheelbase,maxSteer:F25.maxSteer,heel:F25.face};
/** Tilt pivot at the foot of the F25 mast, and the travel its own clips use. */
export const MAST={y:.16,z:1.203,back:.1,forward:.06,tiltSpeed:.09,shift:.14,shiftSpeed:.16,level:.004} as const;
/** Where a point fixed to the mast ends up once the mast is tilted. */
export function mastPoint(tilt:number,y:number,z:number){if(!tilt)return {y,z};const c=Math.cos(tilt),s=Math.sin(tilt),a=y-MAST.y,b=z-MAST.z;return {y:MAST.y+a*c+b*s,z:MAST.z+b*c-a*s};}
export const STILLAGE={hx:.74,hz:.635,slab:.148,height:1.7,loaded:1.7,foot:.08,footX:.66,footZ:.56} as const;
/** The most a fork can be above or below the slab and still be inside a channel. */
export const CHANNEL=.12;
/** Cargo-specific dimensions measured on the approved native model. Default is
 * the original pit dolly, preserving all existing jobs. */
export type CargoProfile={hx:number;hz:number;slab:number;height:number;loaded:number;foot:number;footX:number;footZ:number;tineAt:number;channelBottom:number;channelWalls:readonly (readonly [number,number])[];engageMin:number;engageMax:number;/** Optional virtual extended-tine fitting, matching the rendered native rig. */forkTip?:number};
export const PIT_CARGO:CargoProfile={...STILLAGE,tineAt:F25.tineAt,channelBottom:.03,channelWalls:[[0,.319],[-.59,.149],[.59,.149]],engageMin:.98,engageMax:1.36};
export const POP_CARGO:CargoProfile={hx:.6067,hz:.5067,slab:.1005,height:1.356,loaded:1.356,foot:.01,footX:.591,footZ:.49,tineAt:.29,channelBottom:.024,channelWalls:[[0,.099],[-.492,.099],[.492,.099]],engageMin:.90,engageMax:1.155};
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
export const wrapAngle=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a));
export const forward=(h:number)=>({x:Math.sin(h),z:Math.cos(h)});
/** Point given in the machine frame (across to its left is +x at heading 0). */
export function at(p:{x:number;z:number;heading:number},x:number,z:number){const s=Math.sin(p.heading),c=Math.cos(p.heading);return {x:p.x+x*c+z*s,z:p.z-x*s+z*c};}
export const axle=(p:ForkPose)=>at(p,0,F25.frontAxle);
type Rect={x:number;z:number;hx:number;hz:number;yaw:number};
export const overlaps=(a:Rect,b:Rect)=>penetration(a,b)>0;
/** Shallowest overlap of two rectangles in metres; 0 when they are apart. */
export function penetration(a:Rect,b:Rect){
 let least=Infinity;const dx=b.x-a.x,dz=b.z-a.z;
 for(const yaw of [a.yaw,a.yaw+Math.PI/2,b.yaw,b.yaw+Math.PI/2]){
  const ux=Math.cos(yaw),uz=-Math.sin(yaw);
  const reach=(r:Rect)=>Math.abs(ux*Math.cos(r.yaw)-uz*Math.sin(r.yaw))*r.hx+Math.abs(ux*Math.sin(r.yaw)+uz*Math.cos(r.yaw))*r.hz;
  const deep=reach(a)+reach(b)-Math.abs(dx*ux+dz*uz);if(deep<=0)return 0;least=Math.min(least,deep);
 }
 return least;
}
const rect=(p:ForkPose,z0:number,z1:number,half:number):Rect=>({...at(p,0,(z0+z1)/2),hx:half,hz:(z1-z0)/2,yaw:p.heading});
const asRect=(s:{x:number;z:number;hx:number;hz:number;yaw?:number}):Rect=>({...s,yaw:s.yaw??0});
export const stillageRect=(s:StillagePose,cargo:CargoProfile=PIT_CARGO):Rect=>({x:s.x,z:s.z,hx:cargo.hx,hz:cargo.hz,yaw:s.yaw});
/** Solid above the slab; below it only the two fork channels are open. */
export function stillageSolids(s:StillagePose,cargo:CargoProfile=PIT_CARGO):Solid[]{
 const c=Math.cos(s.yaw),n=Math.sin(s.yaw),out:Solid[]=[{id:'stillage',x:s.x,z:s.z,hx:cargo.hx,hz:cargo.hz,yaw:s.yaw,y0:s.y+cargo.slab+.012,y1:s.y+cargo.loaded}];
 for(const [lx,hx] of cargo.channelWalls)out.push({id:'stillage-channel',x:s.x+lx*c,z:s.z-lx*n,hx,hz:cargo.hz,yaw:s.yaw,y0:s.y+cargo.channelBottom,y1:s.y+cargo.slab});
 return out;
}
/** Fastest forwards and in reverse, metres a second. `slow` runs from 0 to a full creep at 1. */
const topSpeed=(loaded:boolean,slow:number):[number,number]=>{const f=loaded?2.2:F25.forward,r=loaded?1.4:F25.reverse;return [f+(F25.creepForward-f)*slow,r+(F25.creepReverse-r)*slow];};
/** Everything needed to put a machine back exactly as it stood. */
export type ForkliftSave={pose:ForkPose;hold:{x:number;z:number;yaw:number};carrying:boolean;trimmed:boolean};
export class ForkliftMotion{
 pose:ForkPose;
 /** The fitted machine's measured virtual tip, unchanged for all original jobs. */
 get tip(){return this.cargo.forkTip??F25.tip;}
 carrying=false;
 /** Latest contact, for sound and HUD; cleared by the caller. */
 bump:string|null=null;
 /** Stillage frame relative to the forks while it is being carried. */
 private hold={x:0,z:0,yaw:0};
 /** The player has set the side-shift: guidance leaves it alone until the next set-down. */
 trimmed=false;
 /** Ramps and decks under the wheels. Without it the ground is flat, as in every yard job. */
 terrain:Terrain|null=null;
 /** Height and lean at this moment. */
 lie:Lie=LEVEL;
 constructor(x:number,z:number,heading:number,/** What it is picking up. Change it only with nothing on the forks. */public cargo:CargoProfile=PIT_CARGO,readonly chassis:Chassis=F25_CHASSIS){this.pose={x,z,heading,speed:0,steer:0,roll:0,fork:.18,tilt:0,shift:0};}
 save():ForkliftSave{return {pose:{...this.pose},hold:{...this.hold},carrying:this.carrying,trimmed:this.trimmed};}
 /** Back as it stood, at rest and with the wheels straight. */
 restore(s:ForkliftSave){this.pose={...s.pose,speed:0,steer:0,roll:0};this.hold={...s.hold};this.carrying=s.carrying;this.trimmed=!!s.trimmed;this.bump=null;this.settle();}
 /** Puts the machine down on whatever is under it. */
 settle(){this.lie=this.terrain?.rest(this.pose)??LEVEL;}
 /** Which solid the machine, its forks or its load would touch, if any. */
 hit(p:ForkPose,solids:readonly Solid[],stillage:StillagePose|null):string|null{return this.contact(p,solids,stillage).id;}
 /** How deep it stands in anything solid; 0 is a clear place to be. */
 overlap(p:ForkPose,solids:readonly Solid[],stillage:StillagePose|null):number{return this.contact(p,solids,stillage).depth;}
 /** First thing touched, and how deep all contacts are together. */
 private contact(p:ForkPose,solids:readonly Solid[],stillage:StillagePose|null):{id:string|null;depth:number}{
  const c=this.chassis,body=rect(p,c.rear,c.face-.02,c.half),loaded=this.carrying&&stillage;let id:string|null=null,depth=0;
  const front:{r:Rect;y0:number;y1:number}[]=[];
  if(c.carriage)front.push({r:rect(p,c.heel-.14,c.heel-.02,c.carriage),y0:p.fork-.02,y1:p.fork+.9});
  if(p.tilt){
   // Tilted: the same tines and load in short slices, each at its own height.
   const slice=(x:number,hx:number,y0:number,y1:number,z0:number,z1:number)=>{const q=[[y0,z0],[y0,z1],[y1,z0],[y1,z1]].map(([y,z])=>mastPoint(p.tilt,y,z)),a=Math.min(...q.map(o=>o.z)),b=Math.max(...q.map(o=>o.z));front.push({r:{...at(p,x,(a+b)/2),hx,hz:(b-a)/2,yaw:p.heading},y0:Math.min(...q.map(o=>o.y)),y1:Math.max(...q.map(o=>o.y))});};
   const z0=c.heel-.02,run=(this.tip-z0)/6;for(const s of [-1,1])for(let i=0;i<6;i++)slice(p.shift+s*this.cargo.tineAt,F25.tineHalf,p.fork-F25.tine,p.fork,z0+i*run,z0+(i+1)*run);
   if(loaded)for(let i=0;i<4;i++){const y=p.fork-this.cargo.slab,h=this.cargo.loaded/4,turn=Math.abs(Math.sin(this.hold.yaw)),hx=this.cargo.hx+turn*this.cargo.hz,hz=this.cargo.hz+turn*this.cargo.hx;slice(this.hold.x+p.shift,hx,y+i*h,y+(i+1)*h,this.hold.z-hz,this.hold.z+hz);}
  }else front.push(...[-1,1].map(s=>({r:{...at(p,p.shift+s*this.cargo.tineAt,(c.heel-.02+this.tip)/2),hx:F25.tineHalf,hz:(this.tip-c.heel+.02)/2,yaw:p.heading},y0:p.fork-F25.tine,y1:p.fork})));
  if(loaded&&!p.tilt)front.push({r:stillageRect(this.carried(p),this.cargo),y0:p.fork-this.cargo.slab,y1:p.fork-this.cargo.slab+this.cargo.loaded});
  const list=this.carrying||!stillage?solids:[...solids,...stillageSolids(stillage,this.cargo)];
  for(const s of list){
   const r=asRect(s),y0=s.y0??0,y1=s.y1??3;
   const add=(d:number)=>{if(d>0){id??=s.id;depth+=d;}};
   if(y0<2.2)add(penetration(body,r));
   for(const f of front)if(f.y0<y1-.012&&f.y1>y0+.004)add(penetration(f.r,r));
  }
  return {id,depth};
 }
 carried(p:ForkPose=this.pose):StillagePose{const m=mastPoint(p.tilt,p.fork-this.cargo.slab,this.hold.z),c=at(p,this.hold.x+p.shift,m.z);return {...c,y:m.y,yaw:p.heading+this.hold.yaw,...p.tilt?{pitch:p.tilt*(Math.cos(this.hold.yaw)<0?-1:1)}:{}};}
 /** Lowest point of whatever is on the forks, or of the bare tines. */
 private lowest(p:ForkPose){const [y,z0,z1]=this.carrying?[p.fork-this.cargo.slab,this.hold.z-this.cargo.hz,this.hold.z+this.cargo.hz]:[p.fork-F25.tine,this.chassis.heel,this.tip];return Math.min(mastPoint(p.tilt,y,z0).y,mastPoint(p.tilt,y,z1).y);}
 /** Assist takes over: side-shift goes back to guidance. */
 release(){this.trimmed=false;}
 /** Tilt and side-shift levers. Forks and load move together, stop at anything
  * solid, and never go through the floor or a deck. */
 private trim(input:ForkInput,dt:number,solids:readonly Solid[],supports:readonly Support[],stillage:StillagePose|null):string|undefined{
  const p=this.pose,shift=clamp(input.shift??0,-1,1);let tilt=clamp(input.tilt??0,-1,1),issue:string|undefined;
  const clear=(next:ForkPose)=>this.contact(next,solids,stillage).depth<=this.contact(p,solids,stillage).depth+1e-6;
  if(shift){
   this.trimmed=true;const next={...p,shift:clamp(p.shift+shift*MAST.shiftSpeed*dt,-MAST.shift,MAST.shift)};
   if(next.shift!==p.shift){if(clear(next))p.shift=next.shift;else issue=this.carrying?'Something is beside the load. Move clear first.':'Something is beside the forks. Move clear first.';}
  }
  // Released close to level, the mast settles level.
  if(!tilt&&p.tilt&&Math.abs(p.tilt)<.018)tilt=clamp(-p.tilt/(MAST.tiltSpeed*dt||1),-.5,.5);
  if(tilt){
   const next={...p,tilt:clamp(p.tilt+tilt*MAST.tiltSpeed*dt,-MAST.forward,MAST.back)};if(Math.abs(next.tilt)<1e-5)next.tilt=0;
   if(next.tilt!==p.tilt){
    const floor=this.carrying?this.support(this.carried(),supports).y:0,low=this.lowest(next);
    if(low<floor-.006&&low<this.lowest(p)-1e-9)issue=this.carrying?'Raise the load before tilting forward.':'Raise the forks before tilting forward.';
    else if(clear(next))p.tilt=next.tilt;else issue=this.carrying?'Something is in the way of the load. Move clear first.':'Something is in the way of the forks. Move clear first.';
   }
  }
  return issue;
 }
 /** Fork entry relative to the pocket. All values are in metres / radians. */
 entry(s:StillagePose,p:ForkPose=this.pose){
  const dx=s.x-p.x,dz=s.z-p.z,f=forward(p.heading),along=dx*f.x+dz*f.z,across=dx*f.z-dz*f.x;
  let yaw=wrapAngle(s.yaw-p.heading);if(Math.abs(yaw)>Math.PI/2)yaw=wrapAngle(yaw-Math.PI);
  const inserted=this.tip-(along-this.cargo.hz),level=p.fork-(s.y+this.cargo.slab);
  // Where the dolly will be once the machine has turned square on its axle.
  const offset=across-yaw*(along-F25.frontAxle);
  // How far the tines are to one side of the channels when only the side-shift
  // is out by more than the 1.9 cm of play they have: + means they must go left. Zero while they would go in.
  const miss=across-p.shift;
  return {along,across,offset,yaw,inserted,level,aside:this.trimmed&&Math.abs(miss)>.017?miss:0,square:Math.abs(across)<F25.sideShift&&Math.abs(offset)<F25.sideShift&&Math.abs(yaw)<.08,/* Home means in the channels, not merely that far under or over them. */engaged:Math.abs(level)<CHANNEL&&inserted>this.cargo.engageMin&&inserted<this.cargo.engageMax&&Math.abs(miss)<.03&&Math.abs(yaw)<.09};
 }
 /** Highest support under the load; partly covered ledges are never support. */
 support(s:StillagePose,supports:readonly Support[]):{y:number;id:string;blocked?:string}{
  const r=stillageRect(s,this.cargo);let best={y:0,id:'ground'} as {y:number;id:string;blocked?:string};
  for(const q of supports){
   if(!overlaps(r,asRect(q))||s.y<q.y-.05)continue;
   const dx=s.x-q.x,dz=s.z-q.z,c=Math.cos(q.yaw??0),n=Math.sin(q.yaw??0),lx=dx*c-dz*n,lz=dx*n+dz*c;
   // Feet must land on the surface: the slab may overhang only a few cm.
   const ok=Math.abs(lx)+this.cargo.footX-this.cargo.foot<=q.hx+.02&&Math.abs(lz)+this.cargo.footZ-this.cargo.foot<=q.hz+.02;
   best={y:q.y,id:q.id,...ok?{}:{blocked:'Not square on the '+q.label+'. Lift, back off and line up again.'}};
  }
  return best;
 }
 step(input:ForkInput,dt:number,solids:readonly Solid[],supports:readonly Support[],stillage:StillagePose|null):{stillage:StillagePose|null;event:'pickup'|'drop'|'bump'|null;issue?:string}{
  const p=this.pose;dt=clamp(dt,0,.05);let event:'pickup'|'drop'|'bump'|null=null,issue:string|undefined;
  if(input.tilt||input.shift||p.tilt){issue=this.trim(input,dt,solids,supports,stillage);if(this.carrying)stillage=this.carried();}
  // Let go with the forks about central, it is back to centred: a brush of the
  // lever does not cost the player the guidance for the rest of the drive.
  if(this.trimmed&&!input.shift&&Math.abs(p.shift)<.015)this.trimmed=false;
  const lean=this.terrain?this.lie.pitch:0,mast=raised(p.fork),slow=!!input.creep||Math.abs(lean)>.03,creep=slow||mast>0;
  // On a ramp it crawls: slower still going up, a little quicker coming down.
  const up=1-.6*Math.sin(lean),down=1+.6*Math.sin(lean);
  const [fwd,rev]=topSpeed(this.carrying,slow?1:mast);
  p.steer+=(clamp(input.steer,-1,1)-p.steer)*Math.min(1,dt*5);
  p.speed=proportionalDriveSpeed(p.speed,clamp(input.throttle,-1,1),dt,F25.accel*(this.carrying?.75:1),F25.brake,Math.max(fwd*up,Math.abs(p.speed)-F25.brake*dt),Math.max(rev*down,Math.abs(p.speed)-F25.brake*dt),creep);
  // Once the tips are square at the channels, the channel walls guide the forks:
  // a small remaining angle runs out over the first few centimetres of travel.
  // It needs the player's own drive, and a poor approach gets no help at all.
  const lead=!this.carrying&&stillage?this.entry(stillage):null,guided=!!lead&&lead.square&&Math.abs(lead.level)<.1&&lead.inserted>-.3&&lead.inserted<this.cargo.engageMax;
  if(Math.abs(p.speed)>1e-4){
   const a=axle(p),run=Math.abs(p.speed)*dt*.4,h=p.heading-p.speed/this.chassis.wheelbase*Math.tan(p.steer*this.chassis.maxSteer)*dt*(guided?.12:1)+(guided?clamp(lead!.yaw,-run,run):0),mid=forward((h+p.heading)/2),ax=a.x+mid.x*p.speed*dt,az=a.z+mid.z*p.speed*dt,f=forward(h);
   const next:ForkPose={...p,heading:h,x:ax-f.x*F25.frontAxle,z:az-f.z*F25.frontAxle};
   if(guided&&stillage&&!this.trimmed){const e=this.entry(stillage,next);next.shift+=clamp(clamp(e.across,-F25.sideShift,F25.sideShift)-next.shift,-.4*dt,.4*dt);}
   let now=this.contact(next,solids,stillage),deep=0;
   // The guidance never holds anybody fast: where its small turn or shift would press on a wall, they drive as they steer.
   if(guided&&now.id&&now.depth>(deep=this.contact(p,solids,stillage).depth)+1e-6){const own=p.heading-p.speed/this.chassis.wheelbase*Math.tan(p.steer*this.chassis.maxSteer)*dt*.12;for(const turn of [own,p.heading]){const m=forward((turn+p.heading)/2),g=forward(turn),free:ForkPose={...p,heading:turn,x:a.x+m.x*p.speed*dt-g.x*F25.frontAxle,z:a.z+m.z*p.speed*dt-g.z*F25.frontAxle},then=this.contact(free,solids,stillage);if(then.depth<=deep+1e-6){Object.assign(next,free);now=then;break;}}}
   // Backing out of a load with the wheel over, the forks press on the side of it and nothing moves, however long. Straight back is where they came
   // in: they take that until there is room to turn. Only when it is that load that refuses the turn, and never into anything else.
   if(input.throttle<0&&p.speed<0&&!this.carrying&&stillage&&now.id&&now.depth>this.contact(p,solids,stillage).depth+1e-6&&this.contact(next,[],stillage).depth>this.contact(p,[],stillage).depth+1e-6){
    const g=forward(p.heading),back:ForkPose={...p,x:p.x+g.x*p.speed*dt,z:p.z+g.z*p.speed*dt},on=(only:readonly Solid[],load:StillagePose|null)=>this.contact(back,only,load).depth<=this.contact(p,only,load).depth+1e-6;
    if(on([],stillage)&&on(solids,null)&&!this.terrain?.blocked(p,back)){Object.assign(next,back);now=this.contact(back,solids,stillage);}
   }
   const touch=now.id,edge=this.terrain?.blocked(p,next)??null;
   // A touching machine can always leave the way it came, never go deeper.
   if(edge||touch&&now.depth>this.contact(p,solids,stillage).depth+1e-6){this.bump=edge??touch;event='bump';if(Math.abs(p.speed)<.05)event=null;p.speed=0;}
   else{Object.assign(p,{x:next.x,z:next.z,heading:wrapAngle(next.heading),shift:next.shift});p.roll+=p.speed/.34*dt;if(this.terrain)this.settle();}
  }
  // Small fork levelling aid: only when lined up at the pocket with the lift
  // lever released. It never moves the machine or takes any weight.
  if(!input.lift&&!this.carrying&&stillage&&!p.tilt){
   const e=this.entry(stillage),goal=Math.max(F25.minTop,stillage.y+this.cargo.slab-.004);
   if(e.square&&e.inserted>-.9&&e.inserted<this.cargo.engageMin&&Math.abs(goal-p.fork)<.14)p.fork+=clamp(goal-p.fork,-.2*dt,.2*dt);
  }
  // Side-shift: slides the carriage up to 10 cm to meet the channels before
  // the tips go in, holds it there, and centres again once they are out.
  // A side-shift the player has set is theirs: nothing here moves it.
  if(!this.carrying&&!this.trimmed){
   const e=stillage?this.entry(stillage):null,home=e&&e.square&&Math.abs(e.level)<.16&&e.inserted>-1?e.across:0;
   if(!e||e.inserted<-.03||Math.abs(e.across)>1)p.shift+=clamp(home-p.shift,-.16*dt,.16*dt);
  }
  const want=clamp(p.fork+clamp(input.lift,-1,1)*F25.liftSpeed*(this.carrying?.82:1)*dt,F25.minTop,F25.maxTop);
  if(input.lift&&want!==p.fork){
   if(this.carrying){
    const now=this.carried(),under=this.support(now,supports),rest=under.y+this.cargo.slab,tilted=Math.abs(p.tilt)>MAST.level;
    if(tilted&&input.lift<0&&Math.min(want-this.cargo.slab,this.lowest({...p,fork:want}))<=under.y+.01)issue=under.blocked??'Level the forks, then set it down.';
    else if(input.lift<0&&want<=rest){
     if(under.blocked){issue=under.blocked;p.fork=Math.max(rest+.015,want);}
     else{p.fork=rest;p.tilt=0;this.carrying=false;this.trimmed=false;stillage={...this.carried(),y:under.y};event='drop';}
    }else{
     // The load itself can come down on something: never let it sink in.
     const next=this.contact({...p,fork:want},solids,stillage);
     if(next.depth>this.contact(p,solids,stillage).depth+1e-6)issue='Something is in the way of the load. Move clear first.';else p.fork=want;
    }
   }else{
    const e=stillage?this.entry(stillage):null,contact=stillage?stillage.y+this.cargo.slab:0;
    if(stillage&&e!.engaged&&input.lift>0&&p.fork<=contact+.012&&want>contact&&Math.abs(p.tilt)<=MAST.level){p.tilt=0;
     const c=Math.cos(p.heading),n=Math.sin(p.heading),dx=stillage.x-p.x,dz=stillage.z-p.z;
     this.hold={x:dx*c-dz*n-p.shift,z:dx*n+dz*c,yaw:wrapAngle(stillage.yaw-p.heading)};this.carrying=true;p.fork=want;event='pickup';
    }else{
     const touch=this.hit({...p,fork:want},solids,stillage);
     if(p.tilt&&input.lift<0&&this.lowest({...p,fork:want})<-.006)issue='The fork tips are on the ground. Tilt back to level.';
     else if(p.tilt&&input.lift>0&&e&&e.engaged&&touch)issue='Level the forks before lifting.';
     else if(!touch||this.hit(p,solids,stillage))p.fork=want;
     else if(input.lift>0)issue=e&&e.inserted>.1&&Math.abs(e.level)<CHANNEL&&!e.engaged?'Forks are not fully home. Lower a touch and drive in to the mast.':'Something is in the way of the forks. Back out first.';
    }
   }
  }
  if(this.carrying)stillage=this.carried();
  return {stillage,event,...issue?{issue}:{}};
 }
}
/** Optional assist. It only produces the same throttle / steer / lift input a
 * player gives; it cannot place anything or bypass a solid. */
export type Pt={x:number;z:number};
/** Rule 70: forks ride a bit higher when a forklift is on the move. Fork tops with
 * nothing on them, and how far a load is held up off the ground. */
export const TRAVEL={empty:.32,load:.26} as const;
/** The lever while it drives: up to `top` once it is `from` metres along, and back
 * down to `end` over the last `by` metres. */
export type OnTheMove=Readonly<{top:number;from?:number;end?:number;by?:number}>;
export type AssistStep={kind:'drive';path:readonly Pt[];reverse?:boolean;speed?:number;forks?:OnTheMove}|{kind:'fork';top:number}|{kind:'pick'}|{kind:'drop'};
export function line(a:Pt,b:Pt,gap=.35):Pt[]{const d=Math.hypot(b.x-a.x,b.z-a.z),n=Math.max(1,Math.round(d/gap));return Array.from({length:n+1},(_,i)=>({x:a.x+(b.x-a.x)*i/n,z:a.z+(b.z-a.z)*i/n}));}
/** Rounded polyline: straight runs joined by arcs the machine can really turn. */
export function route(corners:readonly Pt[],radius=3.1):Pt[]{
 // Two corners in one place are one corner.
 const points=corners.filter((p,i)=>!i||Math.hypot(p.x-corners[i-1].x,p.z-corners[i-1].z)>.01),out:Pt[]=[];let last=points[0];
 for(let i=1;i<points.length-1;i++){
  const a=points[i-1],b=points[i],c=points[i+1],u=Math.hypot(a.x-b.x,a.z-b.z),v=Math.hypot(c.x-b.x,c.z-b.z),ux=(a.x-b.x)/u,uz=(a.z-b.z)/u,vx=(c.x-b.x)/v,vz=(c.z-b.z)/v;
  const angle=Math.acos(clamp(ux*vx+uz*vz,-1,1)),cut=Math.min(radius/Math.tan(angle/2),u*.98,v*.98);
  const p={x:b.x+ux*cut,z:b.z+uz*cut},q={x:b.x+vx*cut,z:b.z+vz*cut};out.push(...line(last,p));
  // Circular arc through both tangent points.
  const r=cut*Math.tan(angle/2),bis=Math.hypot(ux+vx,uz+vz)||1,cx=b.x+(ux+vx)/bis*r/Math.sin(angle/2),cz=b.z+(uz+vz)/bis*r/Math.sin(angle/2);
  const a0=Math.atan2(p.z-cz,p.x-cx),da=wrapAngle(Math.atan2(q.z-cz,q.x-cx)-a0),n=Math.max(2,Math.ceil(Math.abs(da)*r/.3));
  if(bis>1e-6&&angle<Math.PI-.01)for(let k=1;k<=n;k++)out.push({x:cx+Math.cos(a0+da*k/n)*r,z:cz+Math.sin(a0+da*k/n)*r});
  last=q;
 }
 out.push(...line(last,points[points.length-1]));
 // Curve and straight share their joining point: keep it once, or rounding can
 // make the twin look further away and trap whoever follows the route.
 return out.filter((p,i)=>!i||Math.hypot(p.x-out[i-1].x,p.z-out[i-1].z)>1e-3);
}
export class ForkliftAssist{
 private index=0;private cursor=0;private hold=0;
 constructor(readonly steps:readonly AssistStep[]){}
 get done(){return this.index>=this.steps.length;}
 get step(){return this.steps[this.index]??null;}
 private advance(){this.index++;this.cursor=0;this.hold=0;}
 input(m:ForkliftMotion,stillage:StillagePose|null,dt:number):ForkInput{
  const s=this.step,p=m.pose,still:ForkInput={throttle:0,steer:0,lift:0};if(!s)return still;
  // Stop and level the mast first if the player left it tilted.
  if(p.tilt)return {...still,tilt:clamp(-p.tilt*40,-1,1)};
  if(s.kind==='fork'){const d=s.top-p.fork;if(Math.abs(d)<.008){this.advance();return still;}return {...still,lift:clamp(d*14,-1,1)};}
  if(s.kind==='pick'){if(m.carrying){this.advance();return still;}return {...still,lift:.5};}
  if(s.kind==='drop'){if(!m.carrying){this.hold+=dt;if(this.hold>.35)this.advance();return still;}return {...still,lift:-.7};}
  const a=axle(p),path=s.path,end=path[path.length-1],dir=s.reverse?-1:1;
  // Nearest point over the next couple of metres, never backwards. Looking past
  // the very next point keeps a machine that has drifted wide from losing its place.
  const off=(i:number)=>Math.hypot(path[i].x-a.x,path[i].z-a.z);
  for(let moved=true;moved;){moved=false;const from=this.cursor;for(let i=from+1;i<=Math.min(from+7,path.length-1);i++)if(off(i)<=off(this.cursor)){this.cursor=i;moved=true;}}
  let remain=0;for(let i=this.cursor;i<path.length-1;i++)remain+=Math.hypot(path[i+1].x-path[i].x,path[i+1].z-path[i].z);
  const before=path[path.length-2]??path[0],tx=end.x-before.x,tz=end.z-before.z,tl=Math.hypot(tx,tz)||1,past=((a.x-end.x)*tx+(a.z-end.z)*tz)/tl;
  if(this.cursor>=path.length-2&&past>-.02){if(Math.abs(p.speed)<.03)this.advance();return still;}
  // Pure pursuit on the fixed axle works identically forwards and in reverse.
  const look=s.speed&&s.speed<1?.75:1.05;let j=this.cursor,d=0;while(j<path.length-1&&d<look){d+=Math.hypot(path[j+1].x-path[j].x,path[j+1].z-path[j].z);j++;}
  let gx=path[j].x,gz=path[j].z;if(d<look){gx+=tx/tl*(look-d);gz+=tz/tl*(look-d);}
  const f=forward(p.heading),ex=gx-a.x,ez=gz-a.z,along=(ex*f.x+ez*f.z)*dir,left=ex*f.z-ez*f.x,dist2=Math.max(.05,along*along+left*left),curve=2*left/dist2;
  const steer=clamp(-Math.atan(curve*m.chassis.wheelbase)/m.chassis.maxSteer,-1,1);
  const top=s.speed??(s.reverse?1.25:2.1),cap=topSpeed(m.carrying,raised(p.fork))[dir>0?0:1];
  const target=Math.min(top,Math.max(.16,Math.sqrt(2*.9*Math.max(0,-past>0?Math.max(remain,-past):remain))),1.1+1.6*(1-Math.abs(steer)));
  return {throttle:dir*clamp(target/cap,.1,1),steer:this.hold<.25&&Math.abs(p.speed)<.02?(this.hold+=dt,steer):steer,lift:s.forks?this.lever(s.forks,path,p.fork,remain):0};
 }
 private lever(f:OnTheMove,path:readonly Pt[],fork:number,remain:number):number{
  let gone=0;if(f.from)for(let i=0;i<this.cursor;i++)gone+=Math.hypot(path[i+1].x-path[i].x,path[i+1].z-path[i].z);
  if(gone<(f.from??0))return 0;const d=(f.end!==undefined&&remain<(f.by??1.5)?f.end:f.top)-fork;return Math.abs(d)<.008?0:clamp(d*14,-1,1);
 }
}
/** Why the forks stopped at the dolly instead of going in. */
export const missedChannels=(e:{square:boolean;level:number;aside:number;inserted:number})=>e.square&&e.inserted>.9&&Math.abs(e.level)<CHANNEL?'Forks are home. Raise to take the weight.':!e.square?'Not lined up with the channels. Back off and straighten.':e.aside?'Forks are too far '+(e.aside>0?'right':'left')+'. Back off and side-shift '+(e.aside>0?'left.':'right.'):'Forks at the wrong height for the channels.';

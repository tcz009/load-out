import {at,wrapAngle,type Solid} from '../plant/forklift-motion';
import {Contacts,depths,lineUp,near,type Part,type Rect,type Spot} from '../plant/platform-lift';
export {lineUp,type Spot};
/** A loaded riser on four swivel castors, pushed by hand. Pure game maths in
 * metres: no rendering, no storage, not operating guidance.
 *
 * Heading 0 pushes towards +Z and +PI/2 towards +X. It is heavy: it starts and
 * stops slowly and carries on the way it was going. Every castor has to swing
 * round behind the push first, and while they swing it kicks to one side. */
export type RiserInput={/** + push, - pull */throttle:number;/** + turns it to the right */steer:number;/** + walks it to its left */side:number;creep?:boolean};
export type RiserPose={x:number;z:number;heading:number;/** world speed */vx:number;vz:number;/** rad/s, + to the left */turn:number;/** which way the castors trail, from straight ahead */castor:number;/** metres rolled, for the wheels */roll:number};
export type RiserEvent={kind:'bump'|'braked';id:string;/** speed at contact */hit:number};
/** Half sizes in the push frame, and anything that stands out from the deck. */
export type RiserBody={hx:number;hz:number;/** top of whatever is on it */top:number;extras?:readonly {x:number;z:number;hx:number;hz:number;top:number}[]};
/** GUESS: speeds and weight are chosen for play, not measured. */
export const RISER={forward:1.35,back:.9,side:.55,creep:.42,push:.62,coast:.42,check:1,turn:.62,turnPush:.95,turnCoast:1.1,swing:3.2,kick:.2,still:.03} as const;
/** The person pushing: just behind the back edge, a little left of the middle. */
export const PUSHER={x:.3,behind:.42,half:.2} as const;
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
export const riserRect=(p:{x:number;z:number;heading:number},b:RiserBody,grow=0):Rect=>({x:p.x,z:p.z,hx:b.hx+grow,hz:b.hz+grow,yaw:p.heading});
export const pusherSpot=(p:{x:number;z:number;heading:number},b:RiserBody)=>at(p,PUSHER.x,-(b.hz+PUSHER.behind));
/** Everything about it that can touch something. */
export function riserParts(p:{x:number;z:number;heading:number},b:RiserBody,crew=true):Part[]{
 const out:Part[]=[{rect:riserRect(p,b),top:b.top}];
 for(const e of b.extras??[])out.push({rect:{...at(p,e.x,e.z),hx:e.hx,hz:e.hz,yaw:p.heading},top:e.top});
 if(crew)out.push({rect:{...pusherSpot(p,b),hx:PUSHER.half,hz:PUSHER.half,yaw:p.heading},top:1.8});return out;
}
export const still=(x:number,z:number,heading:number):RiserPose=>({x,z,heading,vx:0,vz:0,turn:0,castor:0,roll:0});
export class RiserMotion{
 /** What happened in the last step; the caller reads and clears it. */
 events:RiserEvent[]=[];
 private contacts=new Contacts();private refused=false;
 constructor(public pose:RiserPose,readonly body:RiserBody){}
 get speed(){return Math.hypot(this.pose.vx,this.pose.vz);}
 get stopped(){return this.speed<RISER.still&&Math.abs(this.pose.turn)<.04;}
 /** Speed the way it is being pushed: + ahead, - back. */
 get ahead(){const p=this.pose;return p.vx*Math.sin(p.heading)+p.vz*Math.cos(p.heading);}
 step(dt:number,input:RiserInput,solids:readonly Solid[],braked=false){
  if(!(dt>0))return;const p=this.pose,slow=input.creep?RISER.creep:1;
  let ahead=clamp(input.throttle,-1,1),side=clamp(input.side,-1,1),steer=clamp(input.steer,-1,1);const wants=Math.hypot(ahead,side)>.12||Math.abs(steer)>.3;
  if(braked){if(wants&&!this.refused){this.refused=true;this.events.push({kind:'braked',id:'brakes',hit:0});}ahead=side=steer=0;}if(!wants)this.refused=false;
  const push=Math.min(1,Math.hypot(ahead,side)),way=Math.atan2(side,ahead);let tx=0,tz=0;
  if(push>.02){
   // The castors swing round behind the push; only then does all of it go into rolling.
   const off=wrapAngle(way-p.castor);p.castor=wrapAngle(p.castor+clamp(off,-RISER.swing*dt*(.35+push),RISER.swing*dt*(.35+push)));
   const line=Math.max(0,Math.cos(off)),grip=.16+.84*line*line,kick=RISER.kick*push*Math.sin(-off);
   const f=ahead*(ahead>0?RISER.forward:RISER.back)*slow*grip-Math.sin(way)*kick*slow,s=side*RISER.side*slow*grip+Math.cos(way)*kick*slow;
   const n=Math.sin(p.heading),c=Math.cos(p.heading);tx=s*c+f*n;tz=-s*n+f*c;
  }
  const dx=tx-p.vx,dz=tz-p.vz,need=Math.hypot(dx,dz),against=tx*p.vx+tz*p.vz<0,rate=(braked?3:push>.02?(against?RISER.check:RISER.push):RISER.coast)*dt;
  if(need<=rate){p.vx=tx;p.vz=tz;}else{p.vx+=dx/need*rate;p.vz+=dz/need*rate;}
  const wt=-steer*RISER.turn*(.55+.45*Math.min(1,this.speed/.6))*(input.creep?.5:1),tr=(braked?4:steer?RISER.turnPush:RISER.turnCoast)*dt;p.turn+=clamp(wt-p.turn,-tr,tr);
  if(this.speed>1e-4||Math.abs(p.turn)>1e-4){
   const go={x:p.x+p.vx*dt,z:p.z+p.vz*dt},turned=p.heading+p.turn*dt,from=riserParts(p,this.body),blocked=(q:{x:number;z:number;heading:number})=>this.contacts.stops(from,riserParts(q,this.body),solids);
   const hit=blocked({...go,heading:turned});
   if(!hit){p.roll+=this.speed*dt*(this.ahead<0?-1:1);p.x=go.x;p.z=go.z;p.heading=wrapAngle(turned);}
   else{
    if(this.contacts.fresh(hit))this.events.push({kind:'bump',id:hit,hit:Math.max(this.speed,Math.abs(p.turn)*Math.hypot(this.body.hx,this.body.hz))});
    // It stops dead against whatever it met, but may still swing clear or slide off it.
    if(p.turn&&!blocked({x:p.x,z:p.z,heading:turned})){p.heading=wrapAngle(turned);p.vx=p.vz=0;}
    else if(!blocked({...go,heading:p.heading})){p.x=go.x;p.z=go.z;p.turn=0;}
    // Shoved along something, it scrapes on past it; only the push into it is lost.
    else if(Math.abs(p.vx)>.02&&!blocked({x:go.x,z:p.z,heading:p.heading})){p.x=go.x;p.vz=p.turn=0;p.vx*=1-1.5*dt;}
    else if(Math.abs(p.vz)>.02&&!blocked({x:p.x,z:go.z,heading:p.heading})){p.z=go.z;p.vx=p.turn=0;p.vz*=1-1.5*dt;}
    else p.vx=p.vz=p.turn=0;
   }
  }
  this.contacts.settle(riserParts(p,this.body),solids);
 }
 clear(solids:readonly Solid[],gap=0){return near(riserParts(this.pose,this.body),solids,gap).size===0;}
 touching(solids:readonly Solid[]){return depths(riserParts(this.pose,this.body),solids);}
 halt(){this.pose.vx=this.pose.vz=this.pose.turn=0;}
}
// ---- Marks ------------------------------------------------------------------
/** How far off a mark still counts, and how close is spot on. */
export type MarkRule={ring:number;yaw:number;spot:number;spotYaw:number};
/** GUESS: taped marks are good to about a hand's width; this close is spot on. */
export const MARK:MarkRule={ring:.34,yaw:.2,spot:.07,spotYaw:.035};
/** The bay is only somewhere to leave it, either way round. */
export const BAY_ROOM:MarkRule={ring:.5,yaw:.35,spot:.5,spotYaw:.35};
export type MarkMiss={/** metres from the middle */off:number;/** radians from square */yaw:number;inside:boolean};
export function markMiss(p:{x:number;z:number;heading:number},m:Spot,rule:MarkRule,eitherWay=false):MarkMiss{
 const e=lineUp(p,m),yaw=eitherWay&&Math.abs(e.yaw)>Math.PI/2?Math.abs(wrapAngle(e.yaw+Math.PI)):Math.abs(e.yaw),off=Math.hypot(e.across,e.along);return {off,yaw,inside:off<=rule.ring&&yaw<=rule.yaw};
}
/** 1 is square and close, falling to 0 at the edge of what counts: near is not good. */
export function markGrade(m:MarkMiss,rule:MarkRule=MARK){
 const part=(v:number,good:number,end:number)=>clamp(1-(v-good)/(end-good),0,1),close=part(m.off,rule.spot,rule.ring),square=part(m.yaw,rule.spotYaw,rule.yaw);return m.inside?.65*close+.35*square:0;
}

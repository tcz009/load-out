import {proportionalDriveSpeed} from '../forklift/drive-input';
import {at,overlaps,wrapAngle,type Solid} from '../plant/forklift-motion';
import {lineUp,type Rect,type Spot} from '../plant/platform-lift';
import {WayDriver,findWay,rollBy,type Roller} from '../plant/way-finder';
/** A mobile tower pushed along on its castors by one person, and climbed from
 * the inside. Sizes are taken off the tower model. Game maths, not a way of working. */
export const TOWER={
 /** half its width and length over the castors */half:.7,long:1,
 /** the frame is drawn this much taller than the model, for its legs wound out to the lamp */tall:1.1,foot:.1,
 /** what they stand on up there, and its top rail */deck:.1+(2.32-.1)*1.1,top:.1+(3.33-.1)*1.1,
 /** back castors behind the middle, and from there to the front ones */axle:.9,wheelbase:1.8,maxSteer:1.15,steerRate:2.6,
 /** GUESS: a heavy thing that rolls well. Slow to start and it rolls on a little. */
 forward:1.15,reverse:.8,accel:.85,brake:1.15,
} as const;
/** Where the person is, in the tower's own space: pushing, and on the rungs at the other end. */
export const PUSH={z:-1.42,half:.27} as const,LADDER={z:.44} as const,STAND={x:0,z:-.3} as const;
const up=(y:number)=>TOWER.foot+(y-TOWER.foot)*TOWER.tall;
/** Floor, every rung, and the deck. The lowest rung is ours: the model starts a big step up. */
export const RUNGS=[0,.47,...[.77,1.09,1.41,1.73,2.05].map(up),TOWER.deck] as const;
/** Rungs for the hands go on above the deck. */
export const HAND_RUNGS=[.77,1.09,1.41,1.73,2.05,2.69,3.01].map(up);
export type TowerPose={x:number;z:number;heading:number;speed:number;steer:number;roll:number};
/** GUESS: seconds for each castor's brake, how fast they walk round, and up and down. */
export const PACE={kick:.3,round:1.9,walk:1.25,up:.62,down:.7,hatch:.45} as const;
/** How far along the way up is the walk in, the climb, and the step off the top. */
export const WAY={in:LADDER.z-PUSH.z,up:TOWER.deck,off:LADDER.z-STAND.z} as const,ALL=WAY.in+WAY.up+WAY.off;
export const towerRect=(p:{x:number;z:number;heading:number},gap=0):Rect=>({x:p.x,z:p.z,hx:TOWER.half+gap,hz:TOWER.long+gap,yaw:p.heading});
const pusher=(p:{x:number;z:number;heading:number}):Rect=>({...at(p,0,PUSH.z),hx:PUSH.half,hz:PUSH.half,yaw:p.heading});
/** Both together, for working out a way through. */
export const pushedRect=(p:{x:number;z:number;heading:number},gap=0):Rect=>{const long=(TOWER.long-PUSH.z+PUSH.half)/2,mid=TOWER.long-long;return {...at(p,0,mid),hx:TOWER.half+gap,hz:long+gap,yaw:p.heading};};
/** The four castors, in the order they are walked round, and where somebody stands to put a foot on each. */
export const CASTORS=[{x:.64,z:-.9},{x:.64,z:.9},{x:-.64,z:.9},{x:-.64,z:-.9}] as const;
const CORNER=CASTORS.map(c=>({x:c.x+Math.sign(c.x)*.46,z:c.z+Math.sign(c.z)*-.12}));
/** The walk round: out from behind, past all four, and back behind it. */
const ROUND=[{x:0,z:PUSH.z},{x:1.02,z:PUSH.z+.02},CORNER[0],CORNER[1],{x:1.02,z:1.42},{x:-1.02,z:1.42},CORNER[2],CORNER[3],{x:-1.02,z:PUSH.z+.02},{x:0,z:PUSH.z}],STOPS=[2,3,6,7];
const LEN=ROUND.map((q,i)=>i?Math.hypot(q.x-ROUND[i-1].x,q.z-ROUND[i-1].z):0),AT=LEN.map((_,i)=>LEN.slice(0,i+1).reduce((a,b)=>a+b,0));
export const AROUND=AT[AT.length-1];
/** Somebody that far round, in the tower's own space, and which castor they are at. */
export function roundAt(d:number){let i=1;while(i<AT.length-1&&AT[i]<d)i++;const u=LEN[i]?Math.min(1,Math.max(0,(d-AT[i-1])/LEN[i])):1,a=ROUND[i-1],b=ROUND[i];return {x:a.x+(b.x-a.x)*u,z:a.z+(b.z-a.z)*u,yaw:Math.atan2(b.x-a.x,b.z-a.z)};}
export type TowerInput={throttle:number;steer:number;/** + up the rungs */climb:number;/** the brakes button */hold:boolean;creep?:boolean};
export type TowerEvent={kind:'bump';id:string;hit:number}|{kind:'locked'|'unlocked'}|{kind:'kick'}|{kind:'rung'}|{kind:'top'|'foot'|'hatch'}|{kind:'braked'|'loose'};
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
export class TowerMotion{
 readonly pose:TowerPose;events:TowerEvent[]=[];
 /** which castors are locked */readonly brakes=[false,false,false,false];/** metres walked round them, and seconds on the one they are at */round=0;private kick=0;
 /** metres along the way up: in, up, and off at the top */way=0;/** 0 shut, 1 open */hatch=0;private told='';private touch='';
 constructor(s:Spot){this.pose={...s,speed:0,steer:0,roll:0};}
 get locked(){return this.brakes.every(Boolean);}get loose(){return !this.brakes.some(Boolean);}
 get stopped(){return Math.abs(this.pose.speed)<.02;}
 /** Behind it, with hands on the frame. */get behind(){return this.way<=0&&this.round<=0;}
 /** Stood on the deck with the hatch shut. */get atop(){return this.way>=ALL-1e-6&&this.hatch<=0;}
 get height(){return clamp(this.way-WAY.in,0,WAY.up);}
 private blocked(p:{x:number;z:number;heading:number},solids:readonly Solid[]){const a=towerRect(p),b=pusher(p);for(const s of solids){if((s.y0??0)>TOWER.top)continue;const q={x:s.x,z:s.z,hx:s.hx,hz:s.hz,yaw:s.yaw??0};if(overlaps(a,q)||(s.y0??0)<1.85&&overlaps(b,q))return s.id;}return '';}
 clear(solids:readonly Solid[]){return !this.blocked(this.pose,solids);}
 step(dt:number,i:TowerInput,solids:readonly Solid[]){
  if(!(dt>0))return;const p=this.pose,pushing=Math.hypot(i.throttle,i.steer)>.25,climbing=Math.abs(i.climb)>.12;
  // Round the four castors, a foot on each, for as long as the button is held.
  if(this.way<=0&&this.stopped&&(i.hold||this.round>0&&this.changing)){if(i.hold)this.wheels(dt);}else if(this.round>0)this.round=0;
  const free=this.behind&&this.loose&&!climbing;
  if(this.behind&&pushing&&!this.loose)this.tell('braked');else if(this.behind&&climbing&&i.climb>0&&!this.locked)this.tell('loose');else if(!pushing&&!climbing)this.told='';
  p.steer+=clamp(clamp(i.steer,-1,1)*TOWER.maxSteer*(free?1:0)-p.steer,-TOWER.steerRate*dt,TOWER.steerRate*dt);const slow=1-.4*Math.abs(p.steer)/TOWER.maxSteer;
  p.speed=proportionalDriveSpeed(p.speed,free?clamp(i.throttle,-1,1):0,dt,TOWER.accel,TOWER.brake,TOWER.forward*slow*(i.creep?.5:1),TOWER.reverse*slow*(i.creep?.5:1),!!i.creep);
  if(Math.abs(p.speed)>1e-4){const next={...p,...rollBy(p,p.speed*dt,p.steer,TOWER)},hit=this.blocked(next,solids),was=this.blocked(p,solids);
   if(hit&&hit!==was){if(hit!==this.touch)this.events.push({kind:'bump',id:hit,hit:Math.abs(p.speed)});this.touch=hit;p.speed=0;}else{if(!hit)this.touch='';p.roll+=p.speed*dt;p.x=next.x;p.z=next.z;p.heading=wrapAngle(next.heading);}}
  // In through the end, up the rungs, through the hatch. Nobody does it on loose castors.
  const over=this.way>WAY.in+.5&&this.way<ALL-1e-6||this.way>=ALL-1e-6&&i.climb<-.12;this.hatch=clamp(this.hatch+(over?dt:-dt)/PACE.hatch,0,1);if(!this.hatch&&!over&&this.told!=='shut'&&this.way>=ALL-1e-6){this.told='shut';this.events.push({kind:'hatch'});}
  if(climbing&&this.locked&&this.round<=0&&this.stopped){
   const was=this.way,h=this.height,on=was>WAY.in&&was<WAY.in+WAY.up,speed=on?(i.climb>0?PACE.up:PACE.down):PACE.walk;let to=clamp(was+i.climb*speed*dt,0,ALL);
   /* the head stops below a hatch that is still shut, and nobody steps on to an open one */if(this.hatch<1){if(was<=WAY.in+.7)to=Math.min(to,WAY.in+.7);else if(was>=ALL-1e-6)to=ALL;}this.way=to;
   const rung=(y:number)=>RUNGS.findIndex((r,k)=>y<(RUNGS[k+1]??99)&&y>=r);if(rung(this.height)!==rung(h))this.events.push({kind:'rung'});if(to>=ALL&&was<ALL)this.events.push({kind:'top'});if(to<=0&&was>0)this.events.push({kind:'foot'});
  }
 }
 /** Part of the way round with some on and some off. */private get changing(){return !this.locked&&!this.loose||this.kick>0;}
 private target=true;
 private wheels(dt:number){
  if(this.round<=0&&!this.kick)this.target=!this.locked;const k=STOPS.findIndex((_,n)=>this.brakes[n]!==this.target),goal=k<0?AROUND:AT[STOPS[k]];
  if(this.round<goal-1e-6){this.round=Math.min(goal,this.round+PACE.round*dt);if(k<0&&this.round>=AROUND-1e-6){this.round=0;this.kick=0;this.events.push({kind:this.target?'locked':'unlocked'});}return;}
  this.kick+=dt;if(this.kick>=PACE.kick){this.kick=0;this.brakes[k]=this.target;this.events.push({kind:'kick'});}
 }
 /** Which castor they have a foot on, and how far pressed, or null on the way between two. */
 get foot():{i:number;u:number}|null{const i=STOPS.findIndex(k=>Math.abs(AT[k]-this.round)<1e-6);return this.round>0&&i>=0&&this.kick>0?{i,u:this.kick/PACE.kick}:null;}
 /** How much of the walk round is done, 0 to 1. */
 get rounds(){return clamp(this.round/AROUND,0,1);}
 private tell(k:'braked'|'loose'){if(this.told===k)return;this.told=k;this.events.push({kind:k});}
}
export const TOWER_ROLLER:Roller={maxSteer:TOWER.maxSteer,wheelbase:TOWER.wheelbase,axle:TOWER.axle,turns:[0,-.3,.3,-.7,.7,-1.05,1.05],step:.36,cell:.32,tall:TOWER.top+.05,span:2.1,shape:pushedRect,reach:.7,ease:1.3};
export const ON_SPOT={across:.28,along:.3,yaw:.25} as const;
export const onTower=(p:{x:number;z:number;heading:number},s:Spot,r:{across:number;along:number;yaw:number}=ON_SPOT)=>{const e=lineUp(p,s);return Math.abs(e.across)<=r.across&&Math.abs(e.along)<=r.along&&Math.abs(e.yaw)<=r.yaw;};
/** The crew push it there, by the same stick. */
export class TowerPusher{
 private think:ReturnType<typeof findWay>|null=null;private way:WayDriver|null=null;private tries=0;private stuck=0;private back={go:0,t:0};lost=false;
 next(dt:number,m:TowerMotion,to:Spot,solids:readonly Solid[],budget=4):{throttle:number;steer:number}{
  const p=m.pose,still={throttle:0,steer:0};if(this.lost)return still;
  if(this.back.t>0){this.back.t-=dt;return {throttle:this.back.go,steer:0};}
  if(!this.way){this.think??=findWay(TOWER_ROLLER,{x:p.x,z:p.z,heading:p.heading},to,solids,[.14,.08,.03][Math.min(2,this.tries)]);const end=performance.now()+budget;let r=this.think.next();while(!r.done&&performance.now()<end)r=this.think.next();if(!r.done)return still;this.think=null;
   if(!r.value){if(++this.tries>4)this.lost=true;else this.back={go:this.tries%2?-.6:.6,t:.9};return still;}this.way=new WayDriver(TOWER_ROLLER,r.value);}
  const i=this.way.input(p);if(this.way.done){this.way=null;if(++this.tries>6)this.lost=true;return still;}
  this.stuck=i.throttle&&Math.abs(p.speed)<.02?this.stuck+dt:0;if(this.stuck>1.6){this.stuck=0;this.way=null;this.back={go:i.throttle>0?-.6:.6,t:1};if(++this.tries>6)this.lost=true;}
  return {throttle:i.throttle,steer:i.steer};
 }
}

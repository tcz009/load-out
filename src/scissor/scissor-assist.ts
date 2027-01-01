import {overlaps,type Solid} from '../plant/forklift-motion';
import {WayDriver,findWay as wayFor,findWayNow as wayNow,type Place,type Roller} from '../plant/way-finder';
import {LIFT,liftRect,lineUp,type LiftInput,type ScissorMotion,type Spot} from './scissor-motion';
import {aimAt,type FocusRule,type LampHand} from '../plant/lamp-focus';
import {LAMP_ROOM,PERSON,REACH,WALK,reachSide} from './scissor-plan';
/** "Crew does it": finds a clear way across the real floor and works the same
 * controls the player has, no faster and with no way through anything. */
/** milliseconds of route finding in one step, so the picture never stutters */
const THINK=4;
const ROLLER:Roller={maxSteer:LIFT.maxSteer,wheelbase:LIFT.wheelbase,axle:LIFT.axle,turns:[0,-.32,.32,-.75,.75,-1.12,1.12],step:.36,cell:.32,tall:LIFT.down+LIFT.head+.05,span:1.4,shape:liftRect,reach:.62,ease:1.1};
export const findWay=(from:Place,to:Spot,solids:readonly Solid[],gap?:number)=>wayFor(ROLLER,from,to,solids,gap);
export const findWayNow=(from:Place,to:Spot,solids:readonly Solid[],gap?:number)=>wayNow(ROLLER,from,to,solids,gap);
export type AssistTask={spot:Spot;hand:LampHand|null;/** how near each lamp must be; not needed with no lamp to point */shift:FocusRule|null;solids:readonly Solid[];/** the crew member crossing, when there is one */crosser:{x:number;z:number;blocked:boolean;/** seconds before they set off again */wait?:number;ahead(d:number):{x:number;z:number}}|null;/** with no lamp: how near it must stop, facing the way the mark does. Without it the machine is going home, and either way round will do */stop?:{across:number;along:number;yaw:number}};
/** What the crew are on: one of these is one "next move". */export type Doing='drive'|'up'|'lamp'|'down'|'home';
export type AssistOut={doing:Doing;input:LiftInput;swing:{pan:number;tilt:number};clamp:boolean;thinking:boolean;lost:boolean};
/** The bay is as good nose in as nose out. */
export const turned=(m:Spot):Spot=>({x:m.x,z:m.z,heading:m.heading+Math.PI});
/** Does one task from start to finish: lower, drive, line up, raise, point, clamp, lower. */
export class ScissorAssist{
 private think:ReturnType<typeof findWay>|null=null;private way:WayDriver|null=null;private tries=0;private slack=0;private lost=false;
 private drop(){this.think=null;this.way=null;}
 next(dt:number,m:ScissorMotion,t:AssistTask):AssistOut{
  const out:AssistOut={doing:'drive',input:{throttle:0,steer:0,lift:0},swing:{pan:0,tilt:0},clamp:false,thinking:false,lost:this.lost},p=m.pose,home=!t.hand,spot=home&&!t.stop&&Math.abs(lineUp(p,t.spot).yaw)>Math.PI/2?turned(t.spot):t.spot,e=lineUp(p,spot),there=t.stop?Math.abs(e.across)<=t.stop.across&&Math.abs(e.along)<=t.stop.along&&Math.abs(e.yaw)<=t.stop.yaw:Math.abs(e.across)<=(home?.3:REACH.across*.6)&&Math.abs(e.along)<=(home?.35:REACH.along*.6)&&(home||spot.z-p.z<LAMP_ROOM-.01)&&Math.abs(e.yaw)<=(home?.3:REACH.yaw*.7);
  if(!there&&!m.lowered){out.doing='down';out.input.lift=-1;return out;}
  if(there&&m.stopped||there&&!m.lowered){this.drop();
   if(!t.hand){out.doing=m.lowered?'home':'down';if(!m.lowered)out.input.lift=-1;return out;}
   const l=t.hand.lamp,side=reachSide(p.floor,l),gap=l.y-REACH.best-p.floor;out.doing=side?'up':'lamp';if(side||Math.abs(gap)>.07){out.input.lift=Math.max(-1,Math.min(1,gap*2.6));if(Math.abs(gap)<.07)out.input.lift=0;if(side)return out;}
   if(Math.abs(p.rise)>.02)return out;const want=aimAt(l),dp=want.pan-t.hand.want.pan,dt2=want.tilt-t.hand.want.tilt,lim=.24*dt,near=t.hand.miss;
   out.swing={pan:Math.max(-lim,Math.min(lim,dp)),tilt:Math.max(-lim,Math.min(lim,dt2))};out.clamp=near<t.shift!.spot*.7||t.hand.clamp>0&&near<t.shift!.ring;return out;
  }
  if(this.lost||there&&!this.way)return out;
  if(!this.way){this.think??=findWay(p,spot,t.solids,[.13,.07,.03][Math.min(2,this.tries)]);out.thinking=true;const until=performance.now()+THINK;let r=this.think.next();while(!r.done&&performance.now()<until)r=this.think.next();if(!r.done)return out;this.think=null;if(!r.value){if(++this.tries>3)this.lost=out.lost=true;return out;}this.way=new WayDriver(ROLLER,r.value);this.slack=0;}
  out.input=this.way.input(p);if(this.way.done){if(++this.tries>6)this.lost=out.lost=true;this.way=null;return out;}
  // Give way: whoever is about to walk through the next two metres goes first, unless it is well clear before they get there.
  const c=t.crosser;if(c&&out.input.throttle){const man=(q:{x:number;z:number})=>({x:q.x,z:q.z,hx:PERSON,hz:PERSON,yaw:0}),AHEAD=[0,.5,1,1.5,2,2.5,3,3.6,4.2],meets=(q:{x:number;z:number;heading:number},room:number)=>AHEAD.find(d=>overlaps(liftRect(q,room),man(c.ahead(d)))),next=this.way.coming(2),
    clear=()=>{const way=this.way!.coming(7),first=Math.min(...next.map(q=>meets(q,.3)??99)),last=way.reduce((n,q,i)=>meets(q,.3)===undefined?n:i,-1),still=Math.abs(p.speed)<.3;return last<way.length-1&&(c.wait??0)+first/WALK>Math.hypot(way[last+1].x-p.x,way[last+1].z-p.z)/LIFT.reverse+(still?1.1:.4);};
   if(next.slice(0,3).some(q=>overlaps(liftRect(q,.2),man(c)))||!c.blocked&&/* truly in their way already, as they see it: then the quickest help is to get out of it */meets(p,.12)===undefined&&next.some(q=>meets(q,.3)!==undefined)&&!clear())out.input={...out.input,throttle:0};}
  // Stuck against something it did not expect: think again from here.
  this.slack=out.input.throttle&&Math.abs(p.speed)<.02?this.slack+dt:0;if(this.slack>2.5){this.slack=0;this.tries++;this.way=null;}
  return out;
 }
}

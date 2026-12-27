import {at,forward,line,overlaps,type Solid} from '../plant/forklift-motion';
import {LIFT,liftRect,lineUp,roll,type LiftInput,type LiftPose,type ScissorMotion,type Spot} from './scissor-motion';
import {aimAt,type LampHand} from '../plant/lamp-focus';
import {PERSON,REACH,reachSide,type ShiftPlan} from './scissor-plan';
/** "Crew does it": finds a clear way across the real floor and works the same
 * controls the player has, no faster and with no way through anything. */
type Node={x:number;z:number;heading:number;gear:1|-1;cost:number;from:Node|null;turn:number;rank:number};
export type Leg={gear:1|-1;points:{x:number;z:number;heading:number}[]};
const STEP=.36,CELL=.32,TURNS=[0,-.32,.32,-.75,.75,-1.12,1.12],HEADS=24,/** how hard it heads for the mark: more is quicker to work out, less is a shorter drive */LEAN=1.8,/** milliseconds of route finding in one step, so the picture never stutters */THINK=4;
class Heap{private a:Node[]=[];get size(){return this.a.length;}
 push(n:Node){const a=this.a;let i=a.length;a.push(n);while(i){const p=i-1>>1;if(a[p].rank<=n.rank)break;a[i]=a[p];i=p;}a[i]=n;}
 pop(){const a=this.a,top=a[0],n=a.pop()!;if(a.length){let i=0;for(;;){let c=i*2+1;if(c>=a.length)break;if(c+1<a.length&&a[c+1].rank<a[c].rank)c++;if(a[c].rank>=n.rank)break;a[i]=a[c];i=c;}a[i]=n;}return top;}}
/** Floor solids only: nothing hangs low enough to meet the lift while it is down. */
const low=(solids:readonly Solid[])=>solids.filter(s=>(s.y0??0)<LIFT.down+LIFT.head+.05);
const fits=(p:{x:number;z:number;heading:number},solids:readonly Solid[],gap:number)=>{const r=liftRect(p,gap);for(const s of solids){const reach=Math.hypot(s.hx,s.hz)+1.4;if(Math.abs(s.x-p.x)>reach||Math.abs(s.z-p.z)>reach)continue;if(overlaps(r,{x:s.x,z:s.z,hx:s.hx,hz:s.hz,yaw:s.yaw??0}))return false;}return true;};
/** Yields now and then, so a phone can spread the thinking over a few frames.
 * Returns the legs, forward and reverse, or null when there is no way. */
export function* findWay(from:{x:number;z:number;heading:number},to:Spot,solids:readonly Solid[],gap=.13):Generator<void,Leg[]|null,void>{
 const floor=low(solids),key=(p:{x:number;z:number;heading:number})=>{const h=((Math.round(p.heading/(Math.PI*2)*HEADS)%HEADS)+HEADS)%HEADS;return (Math.round(p.x/CELL)+100)*100000+(Math.round(p.z/CELL)+100)*100+h;};
 const f=forward(to.heading),open=new Heap(),best=new Map<number,number>(),closed=new Set<number>();
 const ahead=(p:{x:number;z:number;heading:number})=>{const e=lineUp(p,to);return Math.hypot(e.across,e.along)*1.02+Math.abs(e.yaw)*.55+Math.min(1.2,Math.abs(e.across))*.6;};
 // Already wedged close to something: allow the gap it has.
 const room=fits(from,floor,gap)?gap:fits(from,floor,.04)?.04:0;
 const start:Node={...from,gear:1,cost:0,from:null,turn:0,rank:ahead(from)};open.push(start);let count=0,end:Node|null=null;
 while(open.size){
  const n=open.pop(),k=key(n)*2+(n.gear>0?1:0);if(closed.has(k))continue;closed.add(k);if(++count%30===0)yield;if(count>60000)break;
  // Straight on to the mark, or straight back on to it, from anywhere on its line.
  const e=lineUp(n,to),run=Math.abs(e.along),easy=Math.min(1,run/1.6);if(run<3.2&&Math.abs(e.across)<.05+.1*easy&&Math.abs(e.yaw)<.06+.12*easy){let ok=true;for(let s=0;s<run&&ok;s+=.2)ok=fits({x:to.x+f.x*s*Math.sign(e.along),z:to.z+f.z*s*Math.sign(e.along),heading:to.heading},floor,Math.min(room,.05));if(ok&&(run>.5||n===start)){end=n;break;}}
  for(const gear of [1,-1] as const)for(const turn of TURNS){
   const m=roll(n,gear*STEP,turn);if(!fits(m,floor,room)||!fits(roll(n,gear*STEP/2,turn),floor,room))continue;
   const cost=n.cost+STEP*(gear<0?1.7:1)*(1+Math.abs(turn)*.22)+(gear!==n.gear&&n.from?1.1:0)+Math.abs(turn-n.turn)*.12+(fits(m,floor,room+.16)?0:.14),kk=key(m)*2+(gear>0?1:0);
   if(closed.has(kk)||(best.get(kk)??Infinity)<=cost)continue;best.set(kk,cost);open.push({...m,gear,turn,cost,from:n,rank:cost+LEAN*ahead(m)});
  }
 }
 if(!end)return null;
 const nodes:Node[]=[];for(let n:Node|null=end;n;n=n.from)nodes.unshift(n);
 const legs:Leg[]=[];nodes.forEach((n,i)=>{const gear=i?n.gear:nodes[1]?.gear??1;let l=legs[legs.length-1];if(!l||l.gear!==gear){const last=l?.points[l.points.length-1];l={gear,points:last?[last]:[]};legs.push(l);}l.points.push({x:n.x,z:n.z,heading:n.heading});});
 const last={x:to.x,z:to.z,heading:to.heading},tail=line(end,to,.3).slice(1,-1).map(p=>({x:p.x,z:p.z,heading:to.heading}));if(Math.hypot(end.x-to.x,end.z-to.z)>.03){const gear:1|-1=lineUp(end,to).along>0?-1:1,l=legs[legs.length-1];if(l&&(l.gear===gear||l.points.length<2)){l.gear=gear;l.points.push(...tail,last);}else legs.push({gear,points:[{x:end.x,z:end.z,heading:end.heading},...tail,last]});}
 return legs;
}
export function findWayNow(from:LiftPose,to:Spot,solids:readonly Solid[],gap?:number){const g=findWay(from,to,solids,gap);for(;;){const r=g.next();if(r.done)return r.value;}}
/** Follows legs with the back axle, slowing into turns and stops. */
export class WayDriver{
 private leg=0;private at=0;done=false;
 constructor(readonly legs:Leg[],readonly to:Spot){}
 /** Metres to the end of this leg. */
 private left(p:LiftPose){const l=this.legs[this.leg],pts=l.points;let n=Math.hypot(pts[this.at].x-p.x,pts[this.at].z-p.z);for(let i=this.at;i+1<pts.length;i++)n+=Math.hypot(pts[i+1].x-pts[i].x,pts[i+1].z-pts[i].z);return n;}
 /** Places it will be in over the next few metres. */
 coming(metres:number){const pts=this.legs[this.leg]?.points??[];return pts.slice(this.at+1,this.at+2+Math.ceil(metres/STEP));}
 input(p:LiftPose):LiftInput{
  const last=this.leg===this.legs.length-1;if(this.done||!this.legs.length){this.done=true;return {throttle:0,steer:0,lift:0};}
  const l=this.legs[this.leg],pts=l.points;while(this.at+1<pts.length&&Math.hypot(pts[this.at+1].x-p.x,pts[this.at+1].z-p.z)<=Math.hypot(pts[this.at].x-p.x,pts[this.at].z-p.z))this.at++;
  const end=pts[pts.length-1],f=forward(end.heading),past=((p.x-end.x)*f.x+(p.z-end.z)*f.z)*l.gear,left=this.left(p);
  if(this.at>=pts.length-2&&past>-.03||left<.05){if(Math.abs(p.speed)>.03)return {throttle:0,steer:p.steer/LIFT.maxSteer,lift:0};if(last){this.done=true;return {throttle:0,steer:0,lift:0};}this.leg++;this.at=0;return {throttle:0,steer:0,lift:0};}
  // Aim the back axle at a point a little further along.
  const back=(q:{x:number;z:number;heading:number})=>at(q,0,-LIFT.axle),r=back(p);let i=this.at,reach=.62;while(i+1<pts.length&&Math.hypot(back(pts[i]).x-r.x,back(pts[i]).z-r.z)<reach)i++;
  let goal=back(pts[i]);if(i===pts.length-1&&Math.hypot(goal.x-r.x,goal.z-r.z)<reach){const run=reach-Math.hypot(goal.x-r.x,goal.z-r.z);goal={x:goal.x+f.x*run*l.gear,z:goal.z+f.z*run*l.gear};}
  const dx=goal.x-r.x,dz=goal.z-r.z,s=Math.sin(p.heading),c=Math.cos(p.heading),across=dx*c-dz*s,d2=Math.max(.05,dx*dx+dz*dz);
  const want=Math.max(-LIFT.maxSteer,Math.min(LIFT.maxSteer,-Math.atan(2*across/d2*LIFT.wheelbase))),off=Math.abs(want-p.steer);
  // Turn the wheels first, then roll: it can do that standing still.
  if(Math.abs(p.speed)<.05&&off>.3)return {throttle:0,steer:want/LIFT.maxSteer,lift:0};
  const pace=Math.max(.14,Math.min(1,left/1.1))*(1-.35*Math.min(1,Math.abs(want)/LIFT.maxSteer))*(off>.35?.45:1);return {throttle:l.gear*pace,steer:want/LIFT.maxSteer,lift:0};
 }
}
export type AssistTask={spot:Spot;hand:LampHand|null;shift:ShiftPlan;solids:readonly Solid[];/** the crew member crossing, when there is one */crosser:{x:number;z:number;blocked:boolean;/** seconds before they set off again */wait?:number;ahead(d:number):{x:number;z:number}}|null};
export type AssistOut={input:LiftInput;swing:{pan:number;tilt:number};clamp:boolean;thinking:boolean;lost:boolean};
/** The bay is as good nose in as nose out. */
export const turned=(m:Spot):Spot=>({x:m.x,z:m.z,heading:m.heading+Math.PI});
/** Does one task from start to finish: lower, drive, line up, raise, point, clamp, lower. */
export class ScissorAssist{
 private think:ReturnType<typeof findWay>|null=null;private way:WayDriver|null=null;private tries=0;private slack=0;private lost=false;
 private drop(){this.think=null;this.way=null;}
 next(dt:number,m:ScissorMotion,t:AssistTask):AssistOut{
  const out:AssistOut={input:{throttle:0,steer:0,lift:0},swing:{pan:0,tilt:0},clamp:false,thinking:false,lost:this.lost},p=m.pose,home=!t.hand,spot=home&&Math.abs(lineUp(p,t.spot).yaw)>Math.PI/2?turned(t.spot):t.spot,e=lineUp(p,spot),there=Math.abs(e.across)<=(home?.3:REACH.across*.6)&&Math.abs(e.along)<=(home?.35:REACH.along*.6)&&Math.abs(e.yaw)<=(home?.3:REACH.yaw*.7);
  if(!there&&!m.lowered){out.input.lift=-1;return out;}
  if(there&&m.stopped||there&&!m.lowered){this.drop();
   if(!t.hand){if(!m.lowered)out.input.lift=-1;return out;}
   const l=t.hand.lamp,side=reachSide(p.floor,l),gap=l.y-REACH.best-p.floor;if(side||Math.abs(gap)>.07){out.input.lift=Math.max(-1,Math.min(1,gap*2.6));if(Math.abs(gap)<.07)out.input.lift=0;if(side)return out;}
   if(Math.abs(p.rise)>.02)return out;const want=aimAt(l),dp=want.pan-t.hand.want.pan,dt2=want.tilt-t.hand.want.tilt,lim=.24*dt,near=t.hand.miss;
   out.swing={pan:Math.max(-lim,Math.min(lim,dp)),tilt:Math.max(-lim,Math.min(lim,dt2))};out.clamp=near<t.shift.spot*.7||t.hand.clamp>0&&near<t.shift.ring;return out;
  }
  if(this.lost||there&&!this.way)return out;
  if(!this.way){this.think??=findWay(p,spot,t.solids,[.13,.07,.03][Math.min(2,this.tries)]);out.thinking=true;const until=performance.now()+THINK;let r=this.think.next();while(!r.done&&performance.now()<until)r=this.think.next();if(!r.done)return out;this.think=null;if(!r.value){if(++this.tries>3)this.lost=out.lost=true;return out;}this.way=new WayDriver(r.value,spot);this.slack=0;}
  out.input=this.way.input(p);if(this.way.done){if(++this.tries>6)this.lost=out.lost=true;this.way=null;return out;}
  // Give way: whoever is about to walk through the next two metres goes first.
  const c=t.crosser;if(c&&out.input.throttle){const man=(q:{x:number;z:number})=>({x:q.x,z:q.z,hx:PERSON,hz:PERSON,yaw:0}),meets=(q:{x:number;z:number;heading:number})=>[0,.5,1,1.5,2,2.5,3,3.6,4.2].some(d=>overlaps(liftRect(q,.3),man(c.ahead(d)))),next=this.way.coming(2);
   if(next.slice(0,3).some(q=>overlaps(liftRect(q,.2),man(c)))||!c.blocked&&!((c.wait??0)>3.4)&&!meets(p)&&next.some(meets))out.input={...out.input,throttle:0};}
  // Stuck against something it did not expect: think again from here.
  this.slack=out.input.throttle&&Math.abs(p.speed)<.02?this.slack+dt:0;if(this.slack>2.5){this.slack=0;this.tries++;this.way=null;}
  return out;
 }
}

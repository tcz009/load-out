import {F25,ForkliftAssist,ForkliftMotion,axle,line,wrapAngle,type AssistStep,type CargoProfile,type StillagePose} from '../../src/plant/forklift-motion';
/** What the player can see at one look at the screen. `clock` is the game's own
 * running time, so everything here is reckoned in game seconds: a machine that
 * draws three pictures a second is driven by the same rules as a quick one. */
export type Look={clock:number;x:number;z:number;heading:number;fork:number;speed:number;/** the steering wheel, -1 to 1 */wheel:number;carrying:boolean;stillage:StillagePose};
/** What the hands hold until the next look. */
export type Held={steer:number;throttle:number;lift:number};
export const LET_GO:Held={steer:0,throttle:0,lift:0};
const TICK=1/40,STEER=[-1,0,1],GO=[-1,0,1];
/** Hands that think ahead. What they do now reaches the machine `delay` later
 * and stays put for `span`, until the next look. So the driver first works out
 * where the machine will be by then under what is held already, then holds
 * whatever best matches driving that whole stretch attentively. It knows the
 * drawing and the machine, never the game's insides, and only ever gives the
 * same stick or keys a player has. */
export class SteadyDriver{
 /** Measured game seconds between looks, and until a control takes effect. */
 span=.02;delay=0;
 private assist:ForkliftAssist;private held:Held=LET_GO;private given:{at:number;held:Held}[]=[];private clock=-1;private m:ForkliftMotion;private still=0;private was='';
 constructor(steps:readonly AssistStep[],private keys:boolean,cargo?:CargoProfile){this.m=new ForkliftMotion(0,0,0,cargo);this.assist=new ForkliftAssist(steps.map(s=>({...s})));}
 get step(){return this.assist.step;}
 /** Driving forwards at this moment. */
 get pushing(){return this.held.throttle>0&&this.assist.step?.kind==='drive';}
 /** Driving backwards at this moment. */
 get backing(){return this.held.throttle<0&&this.assist.step?.kind==='drive';}
 /** Thinks about this move only: the next one is not begun until this one is seen done. */
 private clone(){const a=Object.assign(Object.create(Object.getPrototypeOf(this.assist)) as ForkliftAssist,this.assist);return Object.assign(a,{steps:this.assist.steps.slice(0,this.assist.steps.indexOf(this.assist.step!)+1)});}
 private roll(from:ForkliftMotion,box:StillagePose|null,seconds:number,hands:(m:ForkliftMotion,dt:number)=>Held){
  const m=new ForkliftMotion(0,0,0,from.cargo);m.restore(from.save());Object.assign(m.pose,from.pose);
  // Too far off to touch in this time: leaving it out changes nothing but the work.
  let s=box&&Math.hypot(box.x-m.pose.x,box.z-m.pose.z)>7+3*seconds?null:box;
  for(let left=seconds;left>1e-6;){const dt=Math.min(TICK,left);s=m.step(hands(m,dt),dt,[],[],s).stillage;left-=dt;}
  return m;
 }
 /** Nothing held, for when the job says wait. */
 rest(look:Look):Held{this.clock=look.clock;return this.give(LET_GO);}
 /** The same hands on a new plan: what they gave a moment ago is still on its way. */
 after(last:SteadyDriver|null){if(last){this.given=last.given;this.held=last.held;}return this;}
 private give(held:Held):Held{this.given.push({at:this.clock,held});if(this.given.length>40)this.given.shift();return this.held=held;}
 /** Backed off from something: straight back to where this approach was still clear, and in again. */
 again(from:{x:number;z:number},times=1):SteadyDriver|null{
  const all=this.assist.steps,s=this.assist.step;if(s?.kind!=='drive'||s.reverse)return null;
  let i=0;for(let k=0,near=Infinity;k<s.path.length;k++){const d=Math.hypot(s.path[k].x-from.x,s.path[k].z-from.z);if(d<near){near=d;i=k;}}
  // Further out each time, for a longer run to straighten up in.
  let gone=0;for(;i>0&&gone<times*1.2;i--)gone+=Math.hypot(s.path[i].x-s.path[i-1].x,s.path[i].z-s.path[i-1].z);
  // A last approach can be shorter than that: then on back along the same straight line.
  const a=s.path[0],b=s.path[1]??a,l=Math.hypot(b.x-a.x,b.z-a.z),more=i===0&&l>.01?Math.min(times*1.2,2.6)-gone:0,lead=more>.1?line({x:a.x-(b.x-a.x)/l*more,z:a.z-(b.z-a.z)/l*more},a):[];
  const path=[...lead,...s.path.slice(i)],p=path[0],back=line(from,p);if(Math.hypot(p.x-from.x,p.z-from.z)<.4)return null;
  const rest=[{kind:'drive',path:back,reverse:true,speed:.8} as AssistStep,{...s,path},...all.slice(all.indexOf(s)+1)];
  return new SteadyDriver(rest,this.keys,this.m.cargo).after(this);
 }
 /** Every move made, and still not quite where it should be: the last approach once more, forks up as they were for it. */
 redo(from:{x:number;z:number}):SteadyDriver|null{
  const all=this.assist.steps;let i=all.length-1;while(i>=0&&(all[i].kind!=='drive'||(all[i] as {reverse?:boolean}).reverse))i--;
  if(i<0||all.slice(i).some(s=>s.kind==='pick'||s.kind==='drop'))return null;
  const s=all[i] as AssistStep&{kind:'drive'},end=s.path[s.path.length-1];let k=s.path.length-1;while(k>0&&Math.hypot(s.path[k].x-end.x,s.path[k].z-end.z)<3.2)k--;
  const height=all.slice(0,i).reverse().find(q=>q.kind==='fork');
  return new SteadyDriver([...height?[height]:[],{kind:'drive',path:line(from,s.path[k]),reverse:true,speed:.8},{...s,path:s.path.slice(k)},...all.slice(i+1)],this.keys,this.m.cargo).after(this);
 }
 /** What the machine feels at a moment: the last thing given at least `delay` before it. */
 private felt(at:number):Held{for(let i=this.given.length-1;i>=0;i--)if(this.given[i].at<=at-this.delay+1e-3)return this.given[i].held;return LET_GO;}
 decide(look:Look):Held{
  const past=this.clock<0?0:Math.max(0,look.clock-this.clock),{m,assist}=this,box=look.carrying?null:look.stillage;this.clock=look.clock;
  Object.assign(m.pose,{x:look.x,z:look.z,heading:look.heading,fork:look.fork,speed:look.speed,steer:look.wheel});m.carrying=look.carrying;
  // The lever moves the forks this far between two looks: near enough is half of it.
  const s=assist.step,near=Math.max(.025,F25.liftSpeed*this.span*.55),down=(fork:number)=>fork<F25.tine+.002;
  // Done only once they will also stop there: a pull still on its way moves them on.
  // Flat on the ground they scrape, and nothing drives: that is never near enough.
  const coming=()=>{let on=look.clock;return this.roll(m,box,this.delay,(_,dt)=>{const h=this.felt(on);on+=dt;return h;});},height=m.pose.fork;let set=true;
  if(s?.kind==='fork'){const rest=coming().pose.fork;set=Math.abs(s.top-height)<near&&Math.abs(s.top-rest)<near&&!down(rest);m.pose.fork=set?s.top:Math.abs(s.top-height)<.04?s.top+.05:height;}
  // Seldom looking up, nobody drives flat out: a set distance per look at most.
  if(s?.kind==='drive'){const steps=assist.steps as (AssistStep&{speed?:number;full?:number})[],q=steps[steps.indexOf(s)];q.full??=q.speed??(s.reverse?1.25:2.1);const slow=(q.full<1?NEAR_REACH:REACH)/(this.span+this.delay);if(q.speed||slow<q.full)q.speed=Math.min(q.full,Math.max(.3,slow));}
  // Up against something with next to nothing left to go: that is as far as it goes.
  const at=[look.x,look.z,look.heading].map(n=>n.toFixed(2)).join();this.still=at===this.was&&s?.kind==='drive'?this.still+past:0;this.was=at;
  if(s?.kind==='drive'&&this.still>.8+this.delay){const a=axle(m.pose),end=s.path[s.path.length-1],b=s.path[s.path.length-2]??a,l=Math.hypot(end.x-b.x,end.z-b.z)||1,ux=(end.x-b.x)/l,uz=(end.z-b.z)/l,left=(end.x-a.x)*ux+(end.z-a.z)*uz;if(left<.16&&Math.abs((end.x-a.x)*uz-(end.z-a.z)*ux)<.25)(s as {path:unknown}).path=[{x:a.x-ux*.2,z:a.z-uz*.2},{x:a.x,z:a.z}];}
  assist.input(m,look.stillage,past);if(!set)m.pose.fork=height;if(!assist.step)return this.give(LET_GO);
  const start=coming(),span=Math.max(this.span,.012);
  let n=0,steer=0,throttle=0,lift=0;const ahead=this.clone(),ideal=this.roll(start,box,span,(q,dt)=>{const i=ahead.input(q,look.stillage,dt);n+=dt;steer+=i.steer*dt;throttle+=i.throttle*dt;return i;});
  steer/=n;throttle/=n;lift=0;
  // The lever is up, down or let go: worth a pull whenever the forks are not near enough yet.
  if(assist.step.kind==='fork'){const d=assist.step.top-start.pose.fork;lift=Math.abs(d)<near&&!down(start.pose.fork)?0:Math.sign(d);}else if(assist.step.kind!=='drive'&&n)lift=assist.step.kind==='pick'?1:look.carrying?-1:0;
  // From a standstill a driver who means to move gives it enough to move.
  const go0=Math.abs(start.pose.speed)<.05&&Math.abs(throttle)>1e-3?Math.sign(throttle):0;if(go0&&Math.abs(throttle)<.1)throttle=go0*.1;
  // Rubbing against something on the way: straighten the wheel, then try a little either side.
  if(assist.step.kind==='drive'&&this.still>.8+this.delay+this.span&&throttle)return this.give({steer:[0,0,1,-1][Math.floor((this.still-this.delay-this.span)/.8)%4],throttle:this.keys?Math.sign(throttle):throttle,lift:0});
  if(!this.keys)return this.give({steer,throttle,lift});
  // Keys are all or nothing: of the ways to hold W A S D now, and once more
  // when looking up again, the pair that stays nearest to where a careful
  // driver would have the machine.
  const turned=(q:ForkliftMotion)=>q.pose.heading-q.pose.speed*q.pose.steer*.09,
   off=(q:ForkliftMotion,w:ForkliftMotion)=>{const a=axle(w.pose),b=axle(q.pose);return (b.x-a.x)**2+(b.z-a.z)**2+(.35*(q.pose.speed-w.pose.speed))**2+(1.1*wrapAngle(turned(q)-turned(w)))**2+(.05*(q.pose.steer-w.pose.steer))**2;},
   try9=(from:ForkliftMotion,want:ForkliftMotion,gos:readonly number[])=>STEER.flatMap(st=>gos.map(go=>{const end=this.roll(from,box,span,()=>({steer:st,throttle:go,lift:0}));return {end,held:{steer:st,throttle:go,lift},cost:off(end,want)+1e-7*(Math.abs(st)+Math.abs(go))};}));
  // Looking often, small corrections are dabs: a key that moves the wheel to where it is
  // wanted, or none. Weighed by one look alone, each dab seems too much and none is given.
  const dab=span*5,wants=steer-start.pose.steer,turn=dab<.75?[Math.abs(wants)<dab*.5?(Math.abs(steer)>.5?Math.sign(steer):0):Math.sign(wants)]:STEER;
  const first=try9(start,ideal,go0?[go0]:GO).filter(t=>turn.includes(t.held.steer));let best=first[0],least=Infinity;
  const later=span>.08?this.roll(ideal,box,span,(q,dt)=>ahead.input(q,look.stillage,dt)):null;
  // Likeliest first. A second look can only add to the cost, so a way that is already
  // dearer than the best pair needs none. Of equals the earlier in the list still wins.
  let pick=-1;for(const [n,t] of [...first.entries()].sort((a,b)=>a[1].cost-b[1].cost)){if(t.cost>least)break;const c=t.cost+(later?Math.min(...try9(t.end,later,GO).map(q=>q.cost)):0);if(c<least||c===least&&n<pick){least=c;best=t;pick=n;}}
  return this.give(best.held);
 }
}
/** Metres covered between one look and the next taking effect, at most: on the open yard, and lining up. */
export const REACH=.8,NEAR_REACH=.25;

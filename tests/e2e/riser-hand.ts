import {wrapAngle,type Solid} from '../../src/plant/forklift-motion';
import {RiserPilot} from '../../src/changeover/changeover-assist';
import type {RiserPlan} from '../../src/changeover/changeover-plan';
import {near as touching} from '../../src/plant/platform-lift';
import {MARK,RISER,RiserMotion,riserParts,still,type RiserInput} from '../../src/changeover/riser-motion';
/** A test player's hands on a riser. On GitHub's machines a look and a push take
 * half a second to a second. The crew's pilot decides forty times a second; asked
 * that seldom it walks the riser back and forth over its marks for minutes.
 * So this one does what a person with slow hands does: on the way it steers for
 * where the riser will be when the push lands, and for the last half metre it
 * gives one short push, lets go, lets it roll out, and only then looks again. */
export type HandMove=RiserInput&{/** hold it this long, then let go */hold?:number;/** let it roll out */rest?:boolean;/** on its marks: brakes */brake?:boolean;lost?:boolean};
const NONE:RiserInput={throttle:0,steer:0,side:0},STEP=1/12;
/** What it could meet from here; empty in the open, so that thinking ahead costs nothing there. */
const close=(p:{x:number;z:number;heading:number},r:RiserPlan,solids:readonly Solid[],room:number)=>{const ids=touching(riserParts(p,r.body),solids,room);return ids.size?solids.filter(o=>ids.has(o.id)):[];};
export class SlowHand{
 private pilot:RiserPilot;private model:RiserMotion;private was:RiserInput=NONE;private pace=.5;private tries=0;private away=false;
 constructor(readonly plan:RiserPlan){this.pilot=new RiserPilot(plan);this.model=new RiserMotion(still(0,0,0),plan.body);}
 private from(m:RiserMotion){Object.assign(this.model.pose,m.pose);this.model.events=[];return this.model;}
 /** Metres and radians off, as one number. */
 private off(p:{x:number;z:number;heading:number}){const t=this.plan.to;return Math.hypot(t.x-p.x,t.z-p.z)+.6*Math.abs(wrapAngle(t.heading-p.heading));}
 /** `took`: seconds since the last look, waits left out. */
 next(took:number,m:RiserMotion,solids:readonly Solid[]):HandMove{
  const p=m.pose,t=this.plan.to,d=Math.hypot(t.x-p.x,t.z-p.z),yaw=Math.abs(wrapAngle(t.heading-p.heading));this.pace+=(Math.min(1.6,Math.max(.1,took))-this.pace)*.3;
  if(d>1)this.away=false;
  if(this.away||d<.5){
   this.away=true;if(!m.stopped)return {...NONE,creep:true,rest:true};
   // Anywhere well inside the painted bay is parked. On the marks it wants spot on, and settles for a hand's width after a few goes.
   const room=this.plan.bay?.3:Math.min(.16,MARK.spot+.015*this.tries);if(d<room&&yaw<(this.plan.bay?.2:Math.min(.085,MARK.spotYaw+.005*this.tries)))return {...NONE,brake:true};
   const near=close(p,this.plan,solids,.6);let best:HandMove|null=null,least=this.off(p)-.01;
   // Try each short push in the head first, roll-out and all, and give the best of them.
   const least_=this.pace/2;for(const hold of [least_,least_+.3,least_+.7,least_+1.3])for(const side of [0,1,-1])for(const throttle of [0,.35,1,-.35,-1])for(const steer of yaw>.02?[0,.6,-.6]:[0]){
    if(!side&&!throttle&&!steer)continue;const q=this.from(m),i={throttle,steer,side,creep:true};for(let s=0;s<hold-1e-6;s+=STEP)q.step(Math.min(STEP,hold-s),i,near);for(let s=0;s<1.5&&!q.stopped;s+=STEP)q.step(STEP,NONE,near);
    const o=this.off(q.pose)+(q.events.length?1:0);if(o<least){least=o;best={...i,hold:hold-least_};}
   }
   this.tries++;if(best)return best;
   if(d<.2&&yaw<.12)return {...NONE,brake:true};this.away=false;
  }
  // On the way: where it will be when this push lands, and only as much turn as fits before the next look.
  const near=close(p,this.plan,solids,1.6),q=this.from(m);for(let s=0;s<this.pace-1e-6;s+=STEP)q.step(Math.min(STEP,this.pace-s),this.was,near);
  const o=this.pilot.next(Math.min(.5,took),q,solids),turn=wrapAngle(t.heading-q.pose.heading),steer=Math.abs(turn)<.05&&Math.abs(q.pose.turn)<.06?0:Math.max(-1,Math.min(1,-(turn-q.pose.turn*(.3+this.pace/2))/(this.pace+.5)/RISER.turn));this.was={...o,steer,side:o.side>.25?1:o.side<-.25?-1:0};return {...this.was,lost:this.pilot.lost};
 }
}

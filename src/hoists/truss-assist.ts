import {wrapAngle} from '../plant/forklift-motion';
import {HOOK,lengthAt,underRun} from './truss-plan';
import {STILL,type JobInput,type TrussJob} from './truss-job';
/** "Crew does it": works the same controls the player has, no faster. The tests
 * and the browser player use it too, so what it can finish, a person can. */
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
export class TrussAssist{
 private wait=0;private calm=0;
 next(dt:number,job:TrussJob):JobInput{
  const s=job.step,out:JobInput={...STILL,drag:{x:0,y:0},swing:{pan:0,tilt:0}};this.wait=Math.max(0,this.wait-dt);if(!s||job.setting>0)return out;
  if(s.do==='lay'){
   const p=job.push!.pose,x=lengthAt(job.plan,s.length),half=job.plan.lengths[s.length]/2;
   // Aim at a point on the line ahead of the nose, then ease up to the run.
   const ahead={x:Math.max(x-1,p.x-2.1),z:0},want=Math.atan2(ahead.x-p.x,ahead.z-p.z),turn=wrapAngle(want-p.heading),left=p.x-x;
   out.steer=clamp(-turn*2.6,-1,1);out.throttle=Math.abs(turn)>.9?.12:clamp(left/1.7,.3,.85)*(1-.4*Math.min(1,Math.abs(turn)));
   // Give way: whoever is about to walk across goes first.
   for(const w of job.walkers)if(job.active(w)){const nose=p.x-half,gap=nose-w.who.x,tail=p.x+half+.8;if(gap>-.2&&gap<1.9&&tail>w.who.x){const near=[0,.6,1.2,2,2.8,3.6].some(d=>Math.abs((w.who.walking?w.who.ahead(d):w.who).z-p.z)<1.05);if(near||w.who.wait>0&&w.who.wait<2.6&&Math.abs(w.who.z-p.z)<4.5)out.throttle=0;}}
   return out;
  }
  if(s.do==='pin'){
   const h=job.pin!;if(h.stage==='aim'){out.drag={x:clamp(-h.at.x*3,-.2,.2)*dt,y:clamp(-h.at.y*3,-.2,.2)*dt};this.wait=.3;}
   else if(h.stage==='drive')out.tap=h.blow<=0&&this.wait<=0&&Math.min(h.swing,1-h.swing)<h.rule.sweet*.6;
   else if(h.stage==='clip'&&h.blow<=0&&this.wait<=0)out.clip=true;return out;
  }
  if(s.do==='hook'){const h=job.hook!;return this.slide(dt,out,h.mark-h.at,h.miss);}
  if(s.do==='cable'){out.drag.x=1.1*dt;return out;}
  if(s.do==='lamp'){
   const w=job.light!;if(!w.hand)return this.slide(dt,out,w.slide.mark-w.slide.at,w.slide.miss);
   const a=job.wanted!,lim=.5*dt;out.swing={pan:clamp(a.pan-w.hand.want.pan,-lim,lim),tilt:clamp(a.tilt-w.hand.want.tilt,-lim,lim)};out.hold=w.hand.miss<job.plan.focus.spot*.6||w.hand.clamp>0&&w.hand.miss<job.plan.focus.ring;return out;
  }
  // Every motor up together, and each one trimmed towards the others as it goes.
  const r=job.rig,q=job.target,mean=r.hoists.reduce((n,h)=>n+h.hook,0)/r.hoists.length,near=job.walkers.some(w=>job.active(w)&&(underRun(job.plan,w.who,.25)||w.who.walking&&job.held<=0&&[.4,.9,1.5,2,2.6].some(d=>underRun(job.plan,w.who.ahead(d),.1))||w.who.wait>0&&w.who.wait<1.2&&job.held<=0));
  if(near){this.calm=.4;if(job.canCall&&!job.under)out.call=true;return out;}if((this.calm-=dt)>0)return out;
  const goal=q.at+.012,to=goal-mean,taking=r.hoists.some((_,i)=>!r.taut(i));
  // Close to the line, let go of the big lever and set each motor on its own.
  if(Math.abs(to)>.16||taking&&mean<q.at-.3){out.all=clamp(to*2.4,-.86,.86)*(Math.abs(to)<.5?.75:1);out.levers=r.hoists.map(h=>clamp((mean-h.hook)*5,-.4,.4));}
  else{const e=r.hoists.map(h=>goal-h.hook);if(e.some(n=>Math.abs(n)>.022))out.levers=e.map(n=>{const l=Math.abs(n)<=.012?0:clamp(n*4.5,-.6,.6);return l&&Math.abs(l)<.16?Math.sign(l)*.16:l;});}
  return out;
 }
 private slide(dt:number,out:JobInput,to:number,miss:number){out.drag.x=clamp(to*3,-.7,.7)*dt;out.hold=miss<HOOK.spot*.6;return out;}
}

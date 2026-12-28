import {FOH_PARK_Z} from '../src/telehandler/job';
import {forkPoint,liftFor,T9,type TeleInput} from '../src/telehandler/tele-motion';
import type {TeleShift} from '../src/telehandler/tele-shift';
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
/** A careful pair of hands on the shared levers, for tests only. It gives the
 * same stick, lever and Creep values a player gives and cannot place or skip anything. */
export class TeleDriver{
 private backing=0;private closer=false;
 /** `calm` is for slow pictures: gentler on the stick, because what it sees is already old. */
 constructor(private calm=false,/** stops this far short of the yellow line at first */private early=0){}
 /** Steer on to the line x = 0, pointing at +Z, in either gear. */
 private follow(s:TeleShift,dir:1|-1,speed:number){
  const p=s.motion.pose,x=p.x+Math.sin(p.heading)*T9.turnAt,want=-dir*Math.sign(x)*Math.min(dir>0?1:.35,Math.atan2(Math.abs(x),dir>0?1.35:3));
  return {throttle:dir*Math.min(speed,this.calm?.45:1),steer:clamp(dir*(this.calm?2.2:4)*(p.heading-want),-1,1),lift:0} as TeleInput;
 }
 next(s:TeleShift):TeleInput{
  const m=s.motion,p=m.pose,c=s.c,still:TeleInput={throttle:0,steer:0,lift:0};
  if(this.backing){if(p.z<this.backing)this.backing=0;else if(m.stowed)return this.follow(s,-1,.6);}
  if(s.phase==='collect'){
   const e=m.entry(s.job);
   if(p.lift>1&&p.reach<.02&&e.inserted<0)return {...still,lift:clamp(-p.lift/3,-1,-.3)};
   if(e.inserted>-.6&&e.inserted<.3&&!e.inside&&(Math.abs(e.across)>.09||Math.abs(p.heading)>.045)){this.backing=c.pickup-8.2;return still;}
   if(e.engaged)return {...still,lift:m.stopped?.7:0};
   const left=1.08-e.inserted;return {...this.follow(s,1,clamp(left*.7,.18,Math.abs(p.heading)>.4||Math.abs(p.x)>.8?.55:.85)),...(e.inserted>-.15?{steer:0}:{})};
  }
  if(s.phase==='carry'){
   const l=m.load!,past=s.past(),room=c.stop-this.early-p.z;
   if(p.reach<.02&&l.y<.12)return {...still,lift:.7};
   if(!this.closer&&p.reach<.02&&room>.06&&(p.lift<=17.8||room>.7)){
    if(p.lift>17.9)return {...still,creep:true,lift:-.35};
    if(room<.7&&Math.abs(s.aim())>.2){this.backing=c.stop-4.5;return still;}
    // High enough to pass over the barrier, or as high as it may be to travel.
    const nose=l.z+.42,over=liftFor(c.barrierTop+.17,0)+.6,tight=over>15.8,low=nose>c.barrier-1.1&&l.y<c.barrierTop+.03;
    if(low&&p.lift<(tight?15.4:over-.5))return {...still,creep:tight,lift:tight?.5:clamp((over+1-p.lift)/4,.2,1)};
    if(!(low&&nose>c.barrier-.3))return this.follow(s,1,clamp(room*.6,.12,.9));}
   if(p.reach>.985&&past<-.27)this.closer=true;
   if(this.closer){if(p.reach>.02)return {...still,reach:-1};if(p.lift>17.3)return {...still,creep:true,lift:-.5};this.closer=false;this.early=0;return still;}
   if(!m.stopped)return still;
   const over=l.z+.42>c.target-.67&&l.y>c.targetTop-.03;
   if(p.lift<s.clearance(true)-.2&&!over)return {...still,lift:clamp((s.clearance(true)+.4-p.lift)/2,.25,1)};
   if(Math.abs(past)>(p.reach>.985?.27:l.y<c.targetTop+.4?.26:.17))return {...still,creep:Math.abs(past)<.8,reach:-Math.sign(past)*clamp(Math.abs(past)*1.2,.3,1)};
   return {...still,creep:l.y<c.targetTop+.25,lift:clamp(-(l.y-c.targetTop)*2.2,-1,-.4)};
  }
  if(s.phase==='retract'){
   const e=m.entry(s.job);if(e.inserted>-.03)return {...still,reach:-.8};
   if(p.reach<.025)return p.lift>17.5?{...still,lift:-.4}:this.follow(s,-1,.4);
   const far=forkPoint(p,0,T9.tip).z+p.z>c.barrier-.3;
   if(far&&p.lift<s.clearance(false)-.2)return {...still,lift:.8};
   return {...still,reach:-1};
  }
  if(s.phase==='return'){
   if(p.lift>17||p.lift>.6&&forkPoint(p,0,T9.tip).z+p.z<c.barrier-.6)return {...still,lift:-1};
   const room=p.z-FOH_PARK_Z;return Math.abs(room)<.12?still:this.follow(s,room>0?-1:1,clamp(Math.abs(room)*.5,.14,.8));
  }
  return still;
 }
}

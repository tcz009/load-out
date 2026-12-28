import {FOH_PARK_Z} from '../src/telehandler/job';
import {forkPoint,T9,type TeleInput} from '../src/telehandler/tele-motion';
import type {TeleShift} from '../src/telehandler/tele-shift';
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
/** A careful pair of hands on the shared levers, for tests only. It gives the
 * same stick and lever values a player gives and cannot place or skip anything. */
export class TeleDriver{
 private backing=false;
 /** Steer on to the line x = 0, pointing at +Z, in either gear. */
 private follow(s:TeleShift,dir:1|-1,speed:number){
  const p=s.motion.pose,x=p.x+Math.sin(p.heading)*T9.turnAt,want=-dir*Math.sign(x)*Math.min(dir>0?1:.35,Math.atan2(Math.abs(x),dir>0?1.35:3));
  return {throttle:dir*speed,steer:clamp(dir*2.6*(p.heading-want),-1,1),lift:0} as TeleInput;
 }
 next(s:TeleShift):TeleInput{
  const m=s.motion,p=m.pose,c=s.c,still:TeleInput={throttle:0,steer:0,lift:0};
  if(s.phase==='collect'){
   const e=m.entry(s.job);
   if(p.lift>1&&p.reach<.02&&e.inserted<0)return {...still,lift:clamp(-p.lift/3,-1,-.3)};
   if(this.backing){if(p.z<c.pickup-7.6)this.backing=false;return this.follow(s,-1,.6);}
   if(e.inserted>-.3&&e.inserted<.05&&!e.square){this.backing=true;return still;}
   if(e.engaged)return {...still,lift:m.stopped?.7:0};
   const left=1.08-e.inserted;return {...this.follow(s,1,clamp(left*.7,.18,Math.abs(p.heading)>.4||Math.abs(p.x)>.8?.55:.85)),...(e.inserted>-.15?{steer:0}:{})};
  }
  if(s.phase==='carry'){
   const l=m.load!,at0=l.z-c.target,room=c.stop-p.z;
   if(p.reach<.02&&l.y<.12)return {...still,lift:.7};
   if(p.reach<.02&&room>.06){const nose=l.z+.42,low=nose>c.barrier-1.1&&l.y<c.barrierTop+.08;
    if(low&&p.lift<16.5)return {...still,lift:clamp((16.8-p.lift)/2,.2,1)};
    if(!(low&&nose>c.barrier-.6))return this.follow(s,1,clamp(room*.6,.12,.9));}
   if(!m.stopped)return still;
   const over=l.z+.42>c.target-.69;
   if(!over&&p.lift<s.clearance(true)-.2)return {...still,lift:clamp((s.clearance(true)+.3-p.lift)/2,.25,1)};
   if(Math.abs(at0)>.1&&!(over&&Math.abs(at0)<.22&&l.y<c.targetTop+.3))return {...still,reach:clamp(-at0*1.2,-1,1)*1};
   return {...still,lift:clamp(-(l.y-c.targetTop)*2.2,-1,-.28)};
  }
  if(s.phase==='retract'){
   const e=m.entry(s.job);if(e.inserted>-.03)return {...still,reach:-.8};
   const far=forkPoint(p,0,T9.tip).z+p.z>c.barrier-.3;
   if(far&&p.lift<s.clearance(false)-.2)return {...still,lift:.8};
   return {...still,reach:-1};
  }
  if(s.phase==='return'){
   if(p.lift>.6)return {...still,lift:-1};
   const room=p.z-FOH_PARK_Z;return Math.abs(room)<.12?still:this.follow(s,room>0?-1:1,clamp(Math.abs(room)*.5,.14,.8));
  }
  return still;
 }
}

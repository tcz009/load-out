/** Pointing and clamping one stage lamp by hand. Pure arithmetic, shared by any
 * job where somebody is up beside a lamp: it knows nothing about how they got
 * there (scissor lift, hoist, harness) and nothing about drawing.
 *
 * Metres and radians. Lamps look towards -Z, where the stage is. */
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
export type Aim={/** 0 looks straight at the stage, + to the right of someone facing it */pan:number;/** down from level */tilt:number};
export type FocusLamp={id:number;x:number;y:number;z:number;/** height of the floor its mark is taped on */deck:number;mark:{x:number;z:number};/** how far from its mark it is found pointing */off:Aim;/** which way it creeps as the clamp bites: -1, 0 or 1 */slip:number};
/** How exact a lamp has to be, and how fast it slides (rad/s) while tightening. */
export type FocusRule={/** landing distance that counts at all */ring:number;/** and the one that is spot on */spot:number;creep:number};
export const AIM_LIMIT={pan:1.05,low:.2,high:1.15} as const;
/** Seconds of holding from loose to tight. */
export const CLAMP_TIME=1.7;
export const holdAim=(a:Aim):Aim=>({pan:clamp(a.pan,-AIM_LIMIT.pan,AIM_LIMIT.pan),tilt:clamp(a.tilt,AIM_LIMIT.low,AIM_LIMIT.high)});
export const validAim=(a:Partial<Aim>|undefined):a is Aim=>!!a&&Number.isFinite(a.pan)&&Number.isFinite(a.tilt)&&Math.abs(a.pan!)<=AIM_LIMIT.pan&&a.tilt!>=AIM_LIMIT.low&&a.tilt!<=AIM_LIMIT.high;
export function aimAt(l:FocusLamp,x=l.mark.x,z=l.mark.z):Aim{const dx=x-l.x,dz=l.z-z;return {pan:Math.atan2(dx,dz),tilt:Math.atan2(l.y-l.deck,Math.hypot(dx,dz))};}
/** Where the middle of the beam meets the floor. */
export function landing(l:FocusLamp,a:Aim){const d=(l.y-l.deck)/Math.tan(Math.max(.08,a.tilt));return {x:l.x+Math.sin(a.pan)*d,z:l.z-Math.cos(a.pan)*d};}
/** Metres from the middle of the beam to the mark. */
export const miss=(l:FocusLamp,a:Aim)=>{const p=landing(l,a);return Math.hypot(p.x-l.mark.x,p.z-l.mark.z);};
/** How the lamp points before anybody has touched it. */
export const found=(l:FocusLamp):Aim=>{const a=aimAt(l);return holdAim({pan:a.pan+l.off.pan,tilt:a.tilt+l.off.tilt});};
/** A lamp in the hands: it has weight, so it trails the hands and settles. */
export class LampHand{
 aim:Aim;/** where the hands are taking it */want:Aim;/** 0 loose to 1 tight */clamp=0;private v={pan:0,tilt:0};
 constructor(readonly lamp:FocusLamp,aim?:Aim){this.aim={...(aim??found(lamp))};this.want={...this.aim};}
 /** Swing by an angle, + to the right and + further down. A tight lamp does not move. */
 swing(pan:number,tilt:number){if(this.clamp<1)this.want=holdAim({pan:this.want.pan+pan,tilt:this.want.tilt+tilt});}
 get miss(){return miss(this.lamp,this.aim);}
 get tight(){return this.clamp>=1;}
 /** Returns true on the one step the clamp comes up tight. */
 step(dt:number,hold:boolean,rule:FocusRule,time:number){
  if(this.tight)return false;
  if(hold&&this.miss<=rule.ring){
   // GUESS: the lamp creeps a little as the clamp bites, so it wants a nudge back.
   if(rule.creep&&this.lamp.slip){const s=rule.creep*dt*this.lamp.slip;this.swing(s*(.72+.28*Math.sin(time*2.3)),s*.3*Math.cos(time*1.4));}
   this.clamp=Math.min(1,this.clamp+dt/CLAMP_TIME);
  }else if(!hold)this.clamp=Math.max(0,this.clamp-dt*.9);
  const stiff=hold?78:62;for(const k of ['pan','tilt'] as const){this.v[k]+=((this.want[k]-this.aim[k])*stiff-this.v[k]*11.5)*dt;this.aim[k]+=this.v[k]*dt;}
  return this.tight;
 }
}

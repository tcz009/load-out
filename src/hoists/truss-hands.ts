import {CORNERS,HOOK,type PinRule} from './truss-plan';
/** The hands-on parts of joining a truss, without any drawing: a pin that is
 * brought to its hole, driven home in timed blows and clipped, and a thing that
 * slides along the truss to a tape mark and is held until it is tight. */
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
export type PinEvent='set'|'good'|'fair'|'glance'|'home'|'refused'|'clipped';
/** What one blow is worth: dead on time, a bit off, and off the edge of the head. GUESS: two good blows drive a pin. */
export const BLOW={good:.5,fair:.3,glance:.08,time:.3} as const;
/** Pin just pushed in by hand. */
export const STARTED=.12;
export class PinHand{
 /** where the pin is held, from the middle of the hole */at:{x:number;y:number};private want:{x:number;y:number};private v={x:0,y:0};private rest=0;private clock=0;
 stage:'aim'|'drive'|'clip'|'done'='aim';/** 0 out, 1 home */depth=0;/** where the hammer is in its swing: 0 is the top, .5 the bottom */swing=.5;/** time left of the blow being struck */blow=0;private told=false;
 constructor(readonly rule:PinRule,readonly corner=0,depth=0){const c=CORNERS[corner];this.at={x:c.side*(corner%2?-.1:.11),y:c.top?.07:.08};this.want={...this.at};if(depth>0){this.stage=depth>=1?'clip':'drive';this.depth=depth;this.at={x:0,y:0};}}
 get miss(){return Math.hypot(this.at.x,this.at.y);}
 /** 1 at the top of the swing, 0 at the bottom. */
 get raised(){return .5+.5*Math.cos(this.swing*Math.PI*2);}
 /** `drag` moves the hand, in metres at the hole. */
 step(dt:number,i:{drag:{x:number;y:number};tap:boolean;clip:boolean}):PinEvent[]{
  const out:PinEvent[]=[];this.clock+=dt;if(this.stage==='done')return out;
  if(this.stage==='aim'){
   for(const k of ['x','y'] as const)this.want[k]=clamp(this.want[k]+i.drag[k],-.16,.16);
   // A pin held at arm's length: it trails the hand a little and is never quite still.
   const shake={x:Math.sin(this.clock*2.1)*.0016,y:Math.cos(this.clock*1.7)*.0014};for(const k of ['x','y'] as const){this.v[k]+=((this.want[k]+shake[k]-this.at[k])*90-this.v[k]*15)*dt;this.at[k]+=this.v[k]*dt;}
   this.rest=this.miss<=this.rule.hole?this.rest+dt:0;if(this.rest>.16){this.stage='drive';this.depth=STARTED;this.at={x:0,y:0};this.swing=.5;out.push('set');}
   if(i.clip&&!this.told){this.told=true;out.push('refused');}return out;
  }
  if(this.blow>0)this.blow=Math.max(0,this.blow-dt);else this.swing=(this.swing+this.rule.beat*dt)%1;
  if(this.stage==='drive'){
   if(i.tap&&this.blow<=0){
    const off=Math.min(this.swing,1-this.swing),kind=off<=this.rule.sweet?'good':off<=this.rule.sweet*2.4?'fair':'glance';out.push(kind);this.blow=BLOW.time;this.swing=.5;
    this.depth=Math.min(1,this.depth+BLOW[kind]);if(this.depth>.985){this.depth=1;this.stage='clip';out.push('home');}
   }
   // The clip hole is still inside the tube: it will not go on. Told once for each pin.
   if(i.clip&&!this.told&&this.stage==='drive'){this.told=true;out.push('refused');}
  }else if(this.stage==='clip'&&i.clip&&this.blow<=0){this.stage='done';out.push('clipped');}
  return out;
 }
}
/** Something with weight that is slid along the truss by hand and then held tight. */
export class SlideHand{
 private want:number;private v=0;/** 0 loose to 1 tight */grip=0;
 constructor(public at:number,readonly mark:number,private lo:number,private hi:number){this.want=at;}
 get miss(){return Math.abs(this.at-this.mark);}
 get tight(){return this.grip>=1;}
 /** Returns true on the one step it comes up tight. */
 step(dt:number,drag:number,hold:boolean){
  if(this.tight)return false;this.want=clamp(this.want+drag,this.lo,this.hi);this.v+=((this.want-this.at)*70-this.v*13)*dt;this.at+=this.v*dt;
  if(hold&&this.miss<=HOOK.ring)this.grip=Math.min(1,this.grip+dt/HOOK.time);else if(!hold)this.grip=Math.max(0,this.grip-dt*1.2);return this.tight;
 }
}

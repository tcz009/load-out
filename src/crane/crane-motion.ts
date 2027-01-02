import {overlaps,wrapAngle,type Solid} from '../plant/forklift-motion';
/** A small crane standing on its legs: the boom swings round, comes up to bring
 * the hook in or down to take it out, and the hook goes up and down on its rope.
 * What hangs on it is a moment behind and settles by itself. Distances are taken
 * off the crane model. Game maths, not a load chart or a way of working. */
export const CRANE={
 /** middle of the turntable behind the middle of the crane */slewZ:-.85,
 /** foot of the boom behind that, how high, and the boom beside the middle */foot:-1.17,footY:2.6,side:-.18,
 /** foot to the wheel the rope runs over */boom:10.23,
 /** the nearest and furthest the hook goes, from the middle of the turntable */near:3.6,far:7.4,
 /** GUESS: how quick everything is. Slow enough to place, quick enough not to wait for. */
 swing:.34,out:1.15,hoist:1.15,
 /** seconds to get going and to stop */ease:.75,
 /** the hook never comes nearer the wheel than this */block:1.5,
 /** the hook's own lowest, with nothing on it */low:.45,
} as const;
/** GUESS: how much a load swings. Kept small on purpose: nice to control, not hard. */
export const SWAY={pull:.42,back:2.3,calm:.5} as const;
export type CraneInput={/** stick across: + is the driver's right */swing:number;/** stick up: + is further out */out:number;/** lever: + is up */hoist:number};
export type CranePose={/** the way the boom points; 0 is over the front */slew:number;r:number;/** height of the hook */h:number;vs:number;vr:number;vh:number;/** how far what hangs there is from straight down, in the world */sx:number;sz:number;svx:number;svz:number};
/** What is picked up. `below` is the hook above the bottom of it. */
export type Lift={hx:number;hz:number;tall:number;below:number;/** the hook above its bottom when the slings are slack, lying on top */slack:number};
export type CraneEvent={kind:'bump';id:string;hit:number}|{kind:'top'}|{kind:'limit'}|{kind:'hooked'}|{kind:'up'}|{kind:'down';x:number;z:number;on:string};
/** Floors it can be put down on: the ground, and a deck. */
export type Floor={id:string;x:number;z:number;hx:number;hz:number;y:number};
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
/** How high the boom stands, in radians, for a hook this far out. */
export const boomAngle=(r:number)=>Math.acos(clamp((r-CRANE.foot)/CRANE.boom,-1,1));
export const tipHeight=(r:number)=>CRANE.footY+CRANE.boom*Math.sin(boomAngle(r));
/** Straight down from the end of the boom. */
export function under(slew:number,r:number){const s=Math.sin(slew),c=Math.cos(slew);return {x:s*r+c*CRANE.side,z:CRANE.slewZ+c*r-s*CRANE.side};}
/** Where the boom has to be for the hook to hang over a place. */
export function over(x:number,z:number){const dz=z-CRANE.slewZ,r=Math.sqrt(Math.max(0,x*x+dz*dz-CRANE.side**2));return {slew:wrapAngle(Math.atan2(x,dz)-Math.atan2(CRANE.side,r)),r};}
export class CraneMotion{
 readonly pose:CranePose;events:CraneEvent[]=[];
 /** on the hook, or standing where it is */hooked=false;/** its bottom is off what it stood on */flying=false;load:{x:number;y:number;z:number;yaw:number};private held=0;private twist=0;private told='';private was={x:0,z:0,vx:0,vz:0};
 constructor(start:{slew:number;r:number;h:number},load:{x:number;z:number;yaw:number;y?:number},readonly kind:Lift,private readonly floors:readonly Floor[]=[]){
  this.pose={...start,vs:0,vr:0,vh:0,sx:0,sz:0,svx:0,svz:0};this.load={y:0,...load};const u=under(start.slew,start.r);this.was={...u,vx:0,vz:0};
 }
 get hook(){const p=this.pose,u=under(p.slew,p.r);return {x:u.x+p.sx,y:p.h,z:u.z+p.sz};}
 get still(){const p=this.pose;return Math.abs(p.vs)<.015&&Math.abs(p.vr)<.04&&Math.abs(p.vh)<.04;}
 /** How much it is swinging, in metres: how far off and how fast together. */
 get sway(){const p=this.pose;return Math.hypot(p.sx,p.sz)+Math.hypot(p.svx,p.svz)/SWAY.back;}
 /** The height of what is under a place, and its name. */
 floor(x:number,z:number){let y=0,id='ground';for(const f of this.floors)if(Math.abs(x-f.x)<f.hx&&Math.abs(z-f.z)<f.hz&&f.y>y){y=f.y;id=f.id;}return {y,id};}
 private hits(at:{x:number;y:number;z:number;yaw:number},solids:readonly Solid[]){
  const k=this.kind,on=this.hooked,r={x:at.x,z:at.z,hx:on?k.hx:.16,hz:on?k.hz:.16,yaw:at.yaw},lo=on?at.y:at.y-.3,hi=on?at.y+k.tall:at.y+.4;
  return solids.find(s=>lo<(s.y1??9)-.015&&hi>(s.y0??0)+.01&&overlaps(r,{x:s.x,z:s.z,hx:s.hx,hz:s.hz,yaw:s.yaw??0}))??null;
 }
 step(dt:number,input:CraneInput,solids:readonly Solid[]){
  if(dt<=0)return;const p=this.pose,k=Math.min(1,dt/CRANE.ease*2.6),old={...p},wasLoad={...this.load},R=CRANE;
  // The further out, the slower it turns, so the hook itself always goes at about the same speed.
  const pace=R.swing*clamp(5.6/p.r,.75,1.25);p.vs+=(-clamp(input.swing,-1,1)*pace-p.vs)*k;p.vr+=(clamp(input.out,-1,1)*R.out-p.vr)*k;p.vh+=(clamp(input.hoist,-1,1)*R.hoist-p.vh)*k;
  // Coming to the end of its travel it slows down rather than bangs.
  const room=p.vr>0?R.far-p.r:p.r-R.near;if(Math.abs(p.vr)>room*2.2+.02)p.vr=Math.sign(p.vr)*(room*2.2+.02);
  if(!this.flying&&this.hooked){/* still standing on something: only the rope moves */p.vs=p.vr=0;}
  p.slew=wrapAngle(p.slew+p.vs*dt);p.r=clamp(p.r+p.vr*dt,R.near,R.far);p.h+=p.vh*dt;
  const top=tipHeight(p.r)-R.block;if(p.h>top){p.h=top;if(p.vh>0)p.vh=0;if(input.hoist>.1)this.tell('top',{kind:'top'});}
  if(input.out>.2&&p.r>R.far-.02||input.out<-.2&&p.r<R.near+.02)this.tell('limit',{kind:'limit'});else if(Math.abs(input.out)<.1&&input.hoist<=0)this.told='';
  // The load is a moment behind the end of the boom.
  const u=under(p.slew,p.r),vx=(u.x-this.was.x)/dt,vz=(u.z-this.was.z)/dt,ax=clamp((vx-this.was.vx)/dt,-4,4),az=clamp((vz-this.was.vz)/dt,-4,4);this.was={...u,vx,vz};
  const w=SWAY.back;p.svx+=(-w*w*p.sx-2*SWAY.calm*w*p.svx-ax*SWAY.pull)*dt;p.svz+=(-w*w*p.sz-2*SWAY.calm*w*p.svz-az*SWAY.pull)*dt;p.sx+=p.svx*dt;p.sz+=p.svz*dt;
  const g=this.hook;
  if(this.hooked){
   const l=this.load,f=this.floor(this.flying?g.x:l.x,this.flying?g.z:l.z);
   if(this.flying){l.x=g.x;l.z=g.z;l.y=g.y-this.kind.below;l.yaw=wrapAngle(p.slew+this.twist);if(l.y<=f.y){l.y=f.y;this.flying=false;p.h=f.y+this.kind.below;p.vh=Math.min(0,p.vh);p.sx=p.sz=p.svx=p.svz=0;this.events.push({kind:'down',x:l.x,z:l.z,on:f.id});}}
   else{/* slings slack or just tight: the hook may come down to rest, and up it takes the load */p.h=Math.max(p.h,l.y+this.kind.slack);if(p.h>=l.y+this.kind.below+.004){this.flying=true;this.twist=wrapAngle(l.yaw-p.slew);l.y=p.h-this.kind.below;/* straight up off the floor: the rope finds its own middle */const q=under(p.slew,p.r);p.sx=l.x-q.x;p.sz=l.z-q.z;p.svx=p.svz=0;this.events.push({kind:'up'});}}
  }else{const f=this.floor(g.x,g.z);if(p.h<f.y+R.low){p.h=f.y+R.low;p.vh=Math.max(0,p.vh);}}
  const body=this.hooked?this.load:{x:g.x,y:g.y,z:g.z,yaw:p.slew};
  if(!this.hooked||this.flying){const hit=this.hits(body,solids);if(hit){
   const before=this.hits(this.hooked?wasLoad:{x:this.was.x,y:old.h,z:this.was.z,yaw:old.slew},solids),speed=Math.hypot(vx+p.svx,p.vh,vz+p.svz);
   if(!before||before.id!==hit.id||this.hooked){/* back to where it was, and everything stops */const up={...wasLoad,y:p.h-this.kind.below},free=this.hooked&&p.h>old.h&&!this.hits(up,solids);/* leaning on something it can still be taken straight up */Object.assign(p,{slew:old.slew,r:old.r,h:free?p.h:old.h,sx:old.sx,sz:old.sz,vs:0,vr:0,vh:free?p.vh:0,svx:0,svz:0});if(free)wasLoad.y=up.y;const q=under(p.slew,p.r);this.was={...q,vx:0,vz:0};if(this.hooked)this.load=wasLoad;this.events.push({kind:'bump',id:hit.id,hit:speed});}}}
 }
 private tell(k:string,e:CraneEvent){if(this.told===k)return;this.told=k;this.events.push(e);}
 /** The rings of the slings on top of the load: the hook goes here. */
 get eye(){return {x:this.load.x,y:this.load.y+this.kind.slack,z:this.load.z};}
 /** Close enough and slow enough: it goes on by itself after a moment. */
 catches(dt:number){
  if(this.hooked)return false;const g=this.hook,e=this.eye,on=Math.hypot(g.x-e.x,g.z-e.z)<.34&&Math.abs(g.y-e.y)<.3&&Math.hypot(this.pose.vs*this.pose.r,this.pose.vr,this.pose.vh)<.45;this.held=on?this.held+dt:0;if(this.held<.45)return false;
  this.held=0;this.hooked=true;this.flying=false;const a=over(this.load.x,this.load.z);Object.assign(this.pose,{slew:a.slew,r:a.r,h:e.y,vs:0,vr:0,vh:0,sx:0,sz:0,svx:0,svz:0});this.was={...under(a.slew,a.r),vx:0,vz:0};this.events.push({kind:'hooked'});return true;
 }
 /** Off it comes, standing where it stands. */
 letGo(){this.hooked=this.flying=false;this.held=-1.2;}
}
/** The crew on the levers: the same stick and lever a player has. */
export class CraneAssist{
 next(m:CraneMotion,to:{x:number;z:number;h:number;/** travel at least this high */high:number;/** hold the height till it is there */}):{input:CraneInput;there:boolean}{
  const p=m.pose,a=over(to.x,to.z),ds=wrapAngle(a.slew-p.slew),dr=a.r-p.r,far=Math.hypot(ds*p.r,dr),s=(d:number,top:number,slow:number)=>clamp(d/slow/top,-1,1),h=far>.12?Math.max(to.high,to.h):to.h,go=p.h>to.high-.35||far<.5;
  const input={swing:go?-s(ds,CRANE.swing*.85,.75):0,out:go?s(dr,CRANE.out,.75):0,hoist:s(h-p.h,CRANE.hoist,.5)};
  // Let it stop swinging before it goes the last bit down.
  if(far<=.12&&input.hoist<0&&m.sway>.09)input.hoist=0;
  return {input,there:far<.1&&Math.abs(to.h-p.h)<.05&&m.still};
 }
}

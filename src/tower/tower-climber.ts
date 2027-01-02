import * as T from 'three';
import type {CrewWalk} from '../barrier/section-carry';
import {place,type Hold} from '../hoists/truss-cast';
import type {CrewSkin} from '../render/crew-skin';
import {HAND_RUNGS,LADDER,PUSH,RUNGS,STAND,TOWER,WAY,roundAt,type TowerMotion} from './tower-motion';
/** The person with the tower: behind it with both hands on its posts, round its
 * brakes, in through the open end and up the rungs, a hand and a boot at a time. */
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n)),smooth=(u:number)=>{u=clamp(u,0,1);return u*u*(3-2*u);},mix=(a:number,b:number,u:number)=>a+(b-a)*u;
const TOP=RUNGS.length-2,LAST=RUNGS[TOP],SOLE={x:.13,rung:.83,deck:-.02} as const,POST={x:.64,y:1.12,z:-.9} as const;
type Sole={x:number;y:number;z:number};
/** Where they are on the way up, in the tower's own space: body, and each sole while it is on a rung. */
export function climbAt(way:number):{y:number;z:number;lean:number;soles:{L:Sole;R:Sole}|null}{
 const h=clamp(way-WAY.in,0,WAY.up),off=clamp((way-WAY.in-WAY.up)/WAY.off,0,1);if(h<=0)return {y:0,z:PUSH.z+Math.max(0,way),lean:0,soles:null};if(off>=1)return {y:TOWER.deck,z:STAND.z,lean:0,soles:null};
 const sole=(s:-1|1,y:number,on:number):Sole=>({x:s*SOLE.x,y,z:mix(LADDER.z,SOLE.rung,on)});
 if(h>=LAST-1e-6){
  // Off the last rung: first one boot goes back on to the deck, then the other.
  const u=clamp(((h-LAST)/(WAY.up-LAST)+off*2)/3,0,1),a=smooth(u/.5),b=smooth((u-.45)/.5),step=(s:-1|1,k:number):Sole=>({x:s*SOLE.x,y:mix(LAST,TOWER.deck,smooth(k*1.6))+Math.sin(Math.PI*k)*.1,z:mix(SOLE.rung,s>0===TOP%2>0?-.34:-.28,k)}),first:-1|1=TOP%2?-1:1;
  const one=step(first,a),two=step(first>0?-1:1,b);return {y:mix(LAST-.3,TOWER.deck,smooth((u-.1)/.8)),z:mix(LADDER.z,STAND.z,smooth(u)),lean:.1*(1-u),soles:first>0?{L:one,R:two}:{L:two,R:one}};
 }
 let i=0;while(RUNGS[i+1]<=h)i++;const u=(h-RUNGS[i])/(RUNGS[i+1]-RUNGS[i]),k=smooth(u),from=i?RUNGS[i-1]:0,lift=Math.sin(Math.PI*k),on=i?1:0,moving:Sole={...sole(1,0,i>1?1:k),y:mix(from,RUNGS[i+1],k)+lift*.03};moving.z-=lift*.1;/* the last one brings both boots level with the top rung, not through the deck */if(i+1>TOP)moving.y=Math.min(moving.y,LAST);
 const still=sole(1,RUNGS[i],on),left=i%2?moving:still,right=i%2?still:moving;const drop=i?mix(.4,.3,clamp((h-RUNGS[1])/.5,0,1)):mix(0,.4,k);
 return {y:Math.max(0,h-drop),z:LADDER.z,lean:.1*(i?1:k),soles:{L:{...left,x:SOLE.x},R:{...right,x:-SOLE.x}}};
}
/** Which rung each hand has, for a body that high: always two apart from its last one, the other hand between. */
export function handsAt(y:number):{L:number;R:number}{const want=y+1.3,near=(odd:number)=>{let best=HAND_RUNGS[odd];for(let i=odd;i<HAND_RUNGS.length;i+=2)if(Math.abs(HAND_RUNGS[i]-want)<Math.abs(best-want))best=HAND_RUNGS[i];return best;};return {L:near(0),R:near(1)};}
export class TowerClimber{
 private yaw=0;/** where they stand on the deck, in the tower's own space */private readonly on={x:STAND.x as number,z:STAND.z as number};
 /** They are back where the way down starts. */
 get back(){return Math.hypot(this.on.x-STAND.x,this.on.z-STAND.z)<.02;}
 constructor(private readonly skin:CrewSkin,private readonly walk:CrewWalk){}
 /** `input`: what the stick asks; `work`: at the lamp, where to stand and both hands on it. */
 pose(m:TowerMotion,dt:number,throttle:number,work:{x:number;z:number;yaw:number;lean:number;holds:[Hold,Hold]}|null,jump=false){
  const p=m.pose,c=Math.cos(p.heading),s=Math.sin(p.heading),w=(x:number,y:number,z:number)=>V(p.x+x*c+z*s,y,p.z-x*s+z*c),dir=(x:number,y:number,z:number)=>V(x*c+z*s,y,-x*s+z*c),skin=this.skin,walk=this.walk;walk.dt=dt;skin.over=null;skin.wheels=false;skin.watch=null;
  const face=(to:number)=>{let by=to-this.yaw;by=Math.atan2(Math.sin(by),Math.cos(by));this.yaw=jump?to:this.yaw+clamp(by,-dt*5.5,dt*5.5);return this.yaw;};
  const bar=(x:number,y:number,z:number,right:boolean):Hold=>({pose:'Grip_Handle',at:w(x,y,z),thumb:dir(right?1:-1,0,0),from:dir(0,.25,-1)}),put=(x:number,y:number,z:number,turn:number,low:number,holds:[Hold,Hold]|null,lean:number,on?:number)=>{const q=w(x,0,z);place(walk,skin,{x:q.x,z:q.z,yaw:p.heading+turn,...on===undefined?{}:{floor:on}},low,holds,lean,dt,true);void y;};
  if(m.round>0){const r=roundAt(m.round),f=m.foot,turn=face(f?(r.x>0?-Math.PI/2:Math.PI/2):r.yaw),k=f?Math.sin(Math.PI*f.u):0;put(r.x,0,r.z,turn,k*.12,null,.1+k*.14);return;}
  if(m.way<=0){
   // Arms out to the two posts, leaning in to it while it is being got going.
   const go=clamp(Math.abs(p.speed)/TOWER.forward,0,1),post=(right:boolean):Hold=>({pose:'Grip_Handle',at:w(right?-POST.x:POST.x,POST.y,POST.z),thumb:V(0,1,0),from:dir(right?.35:-.35,-.05,-1)}),on=!m.loose?null:[post(true),post(false)] as [Hold,Hold];skin.wheels=!!on;put(0,0,PUSH.z,face(0),0,on,on?.12+.1*Math.max(go,Math.abs(throttle)*.6)*(p.speed<-.05?-.6:1):0);return;}
  if(m.atop||Math.hypot(this.on.x-STAND.x,this.on.z-STAND.z)>.01&&m.way>=WAY.in+WAY.up+WAY.off-1e-6){
   // A step or two over to the lamp; hands go up once the feet are there.
   const at=work??{...STAND,yaw:0,lean:0,holds:null},q=this.on,dx=at.x-q.x,dz=at.z-q.z,far=Math.hypot(dx,dz),go=jump?far:Math.min(far,dt*.8);if(far>1e-6){q.x+=dx/far*go;q.z+=dz/far*go;}const near=far-go<.03;
   put(q.x,0,q.z,face(at.yaw),0,near?at.holds:null,near?at.lean:0,TOWER.deck);skin.riding=near;return;}
  this.on.x=STAND.x;this.on.z=STAND.z;
  const q=climbAt(m.way);face(0);if(!q.soles){const near=q.z>LADDER.z-.22,h=handsAt(0);put(0,0,q.z,this.yaw,0,near?[bar(-.2,h.R,.9,true),bar(.2,h.L,.9,false)]:null,near?.06:0);return;}
  const h=handsAt(q.y),o=q.soles;skin.over={L:w(o.L.x,o.L.y,o.L.z),R:w(o.R.x,o.R.y,o.R.z),roll:0,freeL:1,freeR:1};const held=q.z>STAND.z+.12;put(0,0,q.z,this.yaw,0,held?[bar(-.2,h.R,.9,true),bar(.2,h.L,.9,false)]:null,q.lean,q.y);
 }
}

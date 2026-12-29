import {F25,ForkliftAssist,axle,forward,overlaps,wrapAngle,type AssistStep,type CargoProfile,type ForkInput,type ForkPose,type ForkliftMotion,type Pt,type StillagePose} from './forklift-motion';
/** Several forklifts on one floor. Each asks for the ground ahead of it, piece by
 * piece, up to the next place it could stand without being in anybody's way, and
 * gives it back as it passes. Nobody sets off into ground somebody else has, so
 * they queue and give way and can never lock each other in. Whoever is not under
 * these rules, the player and everybody on foot, is simply given room. Game maths. */
export type Box={x:number;z:number;hx:number;hz:number;yaw:number};
export type Mark={x:number;z:number;h:number;/** which step of the plan */step:number;/** a place to wait */hold:boolean;/** something on the forks */load:boolean;/** where it picks up or sets down: it asks for nothing beyond until it is there */dock?:boolean};
const RADIUS=5.2,STEP=.35;
export type Shape={cargo:CargoProfile;/** front axle to the middle of the load */ahead:number};
/** The machine and what is on its forks, with `room` all round. */
export function boxes(m:{x:number;z:number;h:number;load:boolean},s:Shape,room:number):Box[]{
 const f=forward(m.h),at=(z:number,hx:number,hz:number):Box=>({x:m.x+f.x*z,z:m.z+f.z*z,hx:hx+room,hz:hz+room,yaw:m.h});
 return [at((F25.face+F25.rear)/2-F25.frontAxle,F25.half,(F25.face-F25.rear)/2),m.load?at(s.ahead,s.cargo.hx,s.cargo.hz):at((F25.face+F25.tip)/2-F25.frontAxle,.45,(F25.tip-F25.face)/2)];
}
export const standing=(p:ForkPose,load:boolean):Mark=>({...axle(p),h:p.heading,step:-1,hold:false,load});
const meet=(a:readonly Box[],b:readonly Box[])=>a.some(p=>b.some(q=>overlaps(p,q)));
export class Drive{
 readonly marks:Mark[]=[];/** where it is, and how far the ground ahead is its own */at=0;own=0;/** seconds it has been held up, and by whom */held=0;by:'queue'|'person'|null=null;
 private run:ForkliftAssist;private first:number[]=[];
 constructor(readonly who:string,readonly steps:readonly AssistStep[],from:ForkPose,private loaded:boolean,private shape:Shape,hold:(m:Mark)=>boolean,/** named so the job can see it on the way */readonly name=''){
  this.run=new ForkliftAssist(steps);let load=loaded,h=from.heading;
  steps.forEach((s,step)=>{this.first[step]=this.marks.length;if(s.kind==='pick')load=true;if(s.kind==='drop')load=false;if(s.kind!=='drive')return;
   let since=STEP;s.path.forEach((p,i)=>{const q=s.path[i+1],b=s.path[i-1];if(q){const d=Math.hypot(q.x-p.x,q.z-p.z);if(d>1e-6)h=Math.atan2(q.x-p.x,q.z-p.z)+(s.reverse?Math.PI:0);}if(b)since+=Math.hypot(p.x-b.x,p.z-b.z);if(since<STEP&&q)return;since=0;const m:Mark={x:p.x,z:p.z,h:wrapAngle(h),step,hold:false,load};/* Backing on to a lane it goes all the way: it never stops half on. */m.hold=(!s.reverse||!q)&&hold(m);this.marks.push(m);});
   const next=steps[step+1],last=this.marks[this.marks.length-1];if(last&&(!next||next.kind==='pick'||next.kind==='drop'))last.hold=last.dock=true;});
 }
 get done(){return this.run.done;}get step(){return this.run.step;}
 /** Ground it has asked for and not yet left. */
 owned(){return this.marks.slice(Math.max(0,this.at-1),this.own+1);}
 /** Ground it has been kept waiting for: others hold back from it for a while. */
 wants():readonly Mark[]{if(this.by!=='queue'||this.shut||this.held<5||this.held%17>12)return [];let i=this.own+1;while(i<this.marks.length-1&&!this.marks[i].hold)i++;return this.marks.slice(this.own+1,i+1);}
 /** Give back what it cannot use while somebody stands in the way, as far as the next place it can wait. */
 yield(){let i=this.at;while(i<this.own&&!this.marks[i].hold)i++;this.own=Math.min(this.own,i);}
 /** What it waits for is shut, not in use: no good anybody holding back for it. */private shut=false;
 private claim(others:readonly (readonly Mark[])[],wanted:readonly (readonly Mark[])[],free:(m:Mark)=>boolean){
  this.shut=false;const near=(a:Mark,b:Mark)=>(a.x-b.x)**2+(a.z-b.z)**2<RADIUS*RADIUS,here=this.marks.slice(Math.max(0,this.at-1),this.own+1).map(m=>({m,b:boxes(m,this.shape,.14)}));
  // Somebody already right up against it does not stop it drawing away.
  const tight=(q:Mark)=>here.some(h=>h.m===this.marks[this.at]&&near(q,h.m)&&meet(h.b,boxes(q,this.shape,.14)));
  // After you: unless it is standing on the very ground.
  const after=wanted.filter(w=>!w.some(q=>here.some(h=>near(q,h.m)&&meet(h.b,boxes(q,this.shape,.14)))));if(after.length)others=[...others,...after];let i=this.own+1,left=9;
  for(;i<this.marks.length;i++){
   const m=this.marks[i],p=this.marks[i-1];if(m.step===p.step)left-=Math.hypot(m.x-p.x,m.z-p.z);if(p.hold&&(left<0||p.dock&&this.at<i-1))return;
   if(!free(m)){this.shut=true;return;}const mine=boxes(m,this.shape,.14),away=i-this.at<10;for(const o of others)for(let k=0;k<o.length;k++)if(near(m,o[k])&&meet(mine,boxes(o[k],this.shape,.14))&&(!away||!tight(o[k])||meet(boxes(m,this.shape,.02),boxes(o[k],this.shape,.02))))return;
   if(m.hold||i===this.marks.length-1)this.own=i;
  }
 }
 private asked=0;
 /** What it does with the stick and the lever this moment. `room`: boxes round
  * people and the player's machine, to be stopped short of. */
 input(dt:number,m:ForkliftMotion,target:StillagePose|null,others:readonly (readonly Mark[])[],room:readonly Box[],free:(m:Mark)=>boolean,/** what others have been kept waiting for longer */wanted:readonly (readonly Mark[])[]=[]):ForkInput{
  const p=m.pose,a=axle(p),s=this.run.step,k=s?this.steps.indexOf(s):-1,off=(i:number)=>Math.hypot(this.marks[i].x-a.x,this.marks[i].z-a.z);
  if(s?.kind==='drive'){if(this.at<this.first[k])this.at=this.first[k];while(this.at<this.marks.length-1&&this.marks[this.at+1].step===k&&off(this.at+1)<=off(this.at)+1e-6)this.at++;this.own=Math.max(this.own,this.at);}
  if((this.asked-=dt)<=0){this.asked=.12;this.claim(others,wanted,free);}
  const go=this.run.input(m,target,dt);if(!go.throttle){if(s?.kind!=='drive'){this.held=0;this.by=null;}return go;}
  let left=0;for(let i=this.at;i<this.own&&this.marks[i+1].step===k;i++)left+=Math.hypot(this.marks[i+1].x-this.marks[i].x,this.marks[i+1].z-this.marks[i].z);
  // At the end of a step that is its own, it finishes that step however short.
  const ends=this.own>=this.marks.length-1||this.marks[this.own+1].step!==k;let stop=ends?99:left-.1,by:Drive['by']=ends?null:'queue';
  if(room.length){const reach=Math.abs(p.speed)**2/3+1.5;let d=0;for(let i=this.at;i<this.marks.length&&this.marks[i].step===k&&d<reach;i++){if(i>this.at)d+=Math.hypot(this.marks[i].x-this.marks[i-1].x,this.marks[i].z-this.marks[i-1].z);if(meet(boxes(this.marks[i],this.shape,.06),room)){if(d-.6<stop){stop=d-.6;by='person';}break;}}}
  const top=p.fork>.75?(go.throttle>0?F25.creepForward:F25.creepReverse):go.throttle>0?(m.carrying?2.2:F25.forward):(m.carrying?1.4:F25.reverse),v=Math.sqrt(2*1.3*Math.max(0,stop)),want=Math.abs(go.throttle)*top;
  if(stop<=.02)go.throttle=0;else if(want>v)go.throttle*=v/want;
  const waiting=Math.abs(p.speed)<.05&&stop<.12;this.held=waiting?this.held+dt:0;this.by=waiting?by:null;if(waiting&&by==='person'&&this.held>.8)this.yield();return go;
 }
}
/** Straight on at the end of a line, from in front of it. */
export const short=(from:Pt,to:Pt,by:number):Pt=>{const d=Math.hypot(to.x-from.x,to.z-from.z)||1;return {x:to.x-(to.x-from.x)/d*by,z:to.z-(to.z-from.z)/d*by};};

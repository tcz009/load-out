import {PEDESTRIAN_RADIUS,PedestrianWalker,pedestrianClear,pedestrianRecovery,pedestrianSegmentClear,type PedestrianPoint,type PedestrianSolid} from '../render/pedestrian-nav';
/** Shared fixed-tick choreography core for the stadium jobs. No renderer: the
 * scene draws these numbers and tests step the very same ones. */
export type Actor={id:string;x:number;y:number;z:number;yaw:number;gait:number;moving:boolean;carry:boolean;signal:number;visible:boolean;overhead?:boolean};
export type Task=Generator<void,void,void>;
export type Pose={x:number;y:number;z:number;yaw:number};
export const TICK=1/60;
export const ease=(t:number)=>t*t*(3-2*t);
export const turnTo=(a:number,b:number)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
export const person=(id:string,x:number,z:number,yaw=0,visible=true):Actor=>({id,x,y:0,z,yaw,gait:0,moving:false,carry:false,signal:0,visible});
export abstract class SiteMotion{
 activity='';violations=0;stalls=0;recoveries=0;
 protected jobs:{owner:string;gen:Task;blocking:boolean}[]=[];protected queue:(()=>Task)[]=[];protected main:Task|null=null;private clock=0;
 protected walkers=new Map<string,PedestrianWalker>();private hard:readonly PedestrianSolid[]|null=null;
 protected abstract people():readonly Actor[];
 protected abstract hardObjects():readonly PedestrianSolid[];
 protected attach(){/* loads follow their holder */}
 get busy(){return this.main!==null||this.queue.length>0||this.jobs.some(j=>j.blocking);}
 /** Orders still waiting behind the one being worked. */
 get waiting(){return this.queue.length;}
 get active(){return this.busy||this.jobs.length>0;}
 /** Hard objects exactly where they are this tick. */
 solids(){return this.hard??=this.hardObjects();}
 protected clearTasks(){this.jobs=[];this.queue=[];this.main=null;this.activity='';this.walkers.clear();this.hard=null;}
 /** Advance by scene seconds in fixed ticks so faster playback never skips a solid. */
 step(seconds:number,budget=Infinity){this.clock=Math.min(this.clock+seconds,2);const start=performance.now();while(this.clock>=TICK){this.clock-=TICK;this.tick();if(performance.now()-start>budget){this.clock%=TICK;return;}}}
 finish(limit=3000){for(let t=0;t<limit*60&&this.active;t++)this.tick();}
 tick(){
  this.hard=null;if(!this.main&&this.queue.length)this.main=this.queue.shift()!();
  for(const a of this.people())a.moving=false;
  if(this.main&&this.main.next().done)this.main=null;
  for(const j of [...this.jobs])if(this.jobs.includes(j)&&j.gen.next().done)this.jobs=this.jobs.filter(k=>k!==j);
  this.attach();if(!this.busy)this.activity='';
 }
 protected run(owner:string,gen:Task,blocking=true){this.jobs=this.jobs.filter(j=>j.owner!==owner);this.jobs.push({owner,gen,blocking});}
 protected *join(owners:readonly string[]):Task{while(this.jobs.some(j=>owners.includes(j.owner)))yield;}
 protected *wait(seconds:number):Task{for(let t=0;t<seconds;t+=TICK)yield;}
 protected *tween(seconds:number,f:(t:number)=>void):Task{for(let t=0;t<seconds;t+=TICK){f(ease(t/seconds));yield;}f(1);}
 protected face(a:Actor,dx:number,dz:number){const d=turnTo(a.yaw,Math.atan2(dx,dz));a.yaw+=Math.max(-.16,Math.min(.16,d));}
 protected stride(a:Actor,to:PedestrianPoint){const dx=to.x-a.x,dz=to.z-a.z,d=Math.hypot(dx,dz);if(d<1e-6)return;this.face(a,dx,dz);a.gait+=d*4.4;a.moving=true;a.x=to.x;a.z=to.z;}
 protected *walk(a:Actor,goal:PedestrianPoint,speed=2.3,radius=PEDESTRIAN_RADIUS):Task{
  const key=a.id+radius;let walker=this.walkers.get(key),still=0;if(!walker)this.walkers.set(key,walker=new PedestrianWalker(radius));walker.reset();
  while(Math.hypot(goal.x-a.x,goal.z-a.z)>.02){
   const solids=this.solids(),from={x:a.x,z:a.z};let to:PedestrianPoint;
   if(pedestrianClear(from,solids,radius)){to=walker.step(from,goal,solids,speed*TICK);if(!pedestrianSegmentClear(from,to,solids,radius)){this.violations++;to=from;}}
   else{to=pedestrianRecovery(from,solids,speed*TICK,radius)??from;this.recoveries++;}
   if(Math.hypot(to.x-from.x,to.z-from.z)<1e-5){if((still+=TICK)>12){this.stalls++;return;}}else still=0;
   this.stride(a,to);yield;
  }
 }
 protected *turn(a:Actor,yaw:number):Task{while(Math.abs(turnTo(a.yaw,yaw))>.02){this.face(a,Math.sin(yaw),Math.cos(yaw));yield;}}
 /** Hand a load from where it is to a (possibly moving) target pose. */
 protected *handle(p:Pose,seconds:number,target:()=>Pose,hop=.35):Task{const from={x:p.x,y:p.y,z:p.z,yaw:p.yaw};yield* this.tween(seconds,t=>{const to=target();let d=turnTo(from.yaw,to.yaw);if(Math.abs(d)>Math.PI/2)d-=Math.sign(d)*Math.PI;p.x=from.x+(to.x-from.x)*t;p.y=from.y+(to.y-from.y)*t+Math.sin(Math.PI*t)*hop;p.z=from.z+(to.z-from.z)*t;p.yaw=from.yaw+d*t;});}
}

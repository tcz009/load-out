import {at,wrapAngle,type Solid} from '../plant/forklift-motion';
import {near} from '../plant/platform-lift';
import {pedestrianClear,type PedestrianSolid} from '../render/pedestrian-nav';
import {RISER,riserParts,type RiserInput,type RiserMotion} from './riser-motion';
import {allRisers,type RiserPlan} from './changeover-plan';
import {itemsOf,landing,shiftOf,targets,type ChangeSave,type Target} from './changeover-state';
import {ELBOW,HANDS,StageWalk,inReach,standFor,walkable} from './stage-walk';
/** "Crew does it": pushes, walks and touches through the very same controls the
 * player has, no faster and with no way through anything. */
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
export const REST:RiserInput={throttle:0,steer:0,side:0};
type Pose={x:number;z:number;heading:number};
/** Is a straight walk between two poses clear, with a little room? */
export function clearRun(a:Pose,b:Pose,r:RiserPlan,solids:readonly Solid[]){const n=Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/.15)+1,turn=wrapAngle(b.heading-a.heading);for(let i=1;i<=n;i++){const u=i/n;if(near(riserParts({x:a.x+(b.x-a.x)*u,z:a.z+(b.z-a.z)*u,heading:a.heading+turn*u},r.body),solids,.02).size)return false;}return true;}
export class RiserPilot{
 private leg=-1;lost=false;done=false;private stuck=0;private ease=0;private eased=0;
 constructor(readonly plan:RiserPlan){}
 next(dt:number,m:RiserMotion,solids:readonly Solid[]):RiserInput{
  const p=m.pose,route=this.plan.route,last=route.length-1;if(this.done||this.lost)return REST;
  // Wedged against something: ease straight back a little, then look for the way again.
  if(this.ease>0){if((this.ease-=dt)<=0)this.leg=-1;return this.ease>.5?{throttle:-.6,steer:0,side:0}:REST;}
  if(this.leg<0){// Join the marked way as far along as there is a clear run to.
   for(let i=last;i>=0&&this.leg<0;i--)if(clearRun(p,route[i],this.plan,solids))this.leg=i;if(this.leg<0){this.lost=true;return REST;}}
  while(this.leg<last&&Math.hypot(route[this.leg].x-p.x,route[this.leg].z-p.z)<.35)this.leg++;
  const q=route[this.leg],dx=q.x-p.x,dz=q.z-p.z,d=Math.hypot(dx,dz),yaw=wrapAngle(q.heading-p.heading),end=this.leg===last;
  if(end&&d<.03&&Math.abs(yaw)<.012){if(m.stopped)this.done=true;return {...REST,creep:true};}
  // Speed it can still stop from, less where there is a corner to turn.
  const left=end?d:d+.45,pace=Math.min(end&&d<.5?.32:1.05,Math.sqrt(2*.3*left)),f=at({x:0,z:0,heading:p.heading},0,1),l=at({x:0,z:0,heading:p.heading},1,0),k=d>1e-4?pace/d:0;
  const vx=dx*k,vz=dz*k,ahead=vx*f.x+vz*f.z,side=vx*l.x+vz*l.z,creep=end&&d<.5,slow=creep?RISER.creep:1;
  const out:RiserInput={throttle:clamp(ahead/((ahead>0?RISER.forward:RISER.back)*slow),-1,1),side:clamp(side/(RISER.side*slow),-1,1),steer:clamp(-(yaw*2.4-p.turn*.9)/RISER.turn,-1,1),creep};
  if(end&&d<.03)out.throttle=out.side=0;
  this.stuck=m.speed<.02&&d>.06?this.stuck+dt:0;if(this.stuck>1.2){this.stuck=0;if(++this.eased>5)this.lost=true;else this.ease=2;}return out;
 }
}
export type AssistOut={riser:RiserInput;/** touch this now */touch:string|null;lost:boolean};
const far=(t:Target,p:{x:number;z:number})=>Math.hypot(t.x-p.x,t.z-p.z);
export class ChangeAssist{
 private pilot:RiserPilot|null=null;private wait=0;private tries=0;private going='';lost=false;
 next(dt:number,s:ChangeSave,me:StageWalk,m:RiserMotion|null,solids:readonly Solid[],walk:readonly PedestrianSolid[],/** hands on the riser */gripped=true):AssistOut{
  const out:AssistOut={riser:REST,touch:null,lost:this.lost};
  if(m&&!gripped)return out;
  if(m){const plan=allRisers(shiftOf(s)).find(r=>s.risers[r.id].step==='rolling')!;if(this.pilot?.plan!==plan)this.pilot=new RiserPilot(plan);out.riser=this.pilot.next(dt,m,solids);out.lost=this.lost=this.pilot.lost;if(this.pilot.done)out.touch='brake:'+plan.id+':0';return out;}
  this.pilot=null;if((this.wait-=dt)>0)return out;const list=targets(s);if(!list.length)return out;
  if(me.busy)return out;
  const kept=list.find(t=>t.thing===this.going),best=kept??list.reduce((a,b)=>far(a,me)<=far(b,me)?a:b),mark=best.thing.startsWith('mark:');
  const land=landing(s,best.thing),down=land?walkable([land])[0]:null,there=mark?me.arrived&&me.facing&&this.going===best.thing:inReach(me,best)&&(!me.route||me.facing)&&(!down||pedestrianClear(me,[down],ELBOW));
  if(there){this.wait=.3;this.tries=0;this.going='';me.stop();out.touch=best.thing==='box'?'sock:'+itemsOf(shiftOf(s)).find(q=>q.key===s.hold!.id)!.item.socket:best.thing;return out;}
  if(kept&&me.arrived)return out;
  const stand=standFor(me,best,walk,mark?HANDS:undefined,down);this.going=best.thing;
  if(!stand||!me.goTo(stand,best,walk)){this.going='';this.wait=.6;if(++this.tries>6)this.lost=out.lost=true;}return out;
 }
}

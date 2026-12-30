import {at,wrapAngle} from '../plant/forklift-motion';
import {pedestrianClear,pedestrianRecovery,pedestrianRoute,pedestrianSegmentClear,type PedestrianPoint,type PedestrianSolid} from '../render/pedestrian-nav';
import {DECK,STEPS,riserSolids,stepsSpot,type RiserPlan,type ShiftPlan} from './changeover-plan';
import {activeRiser,castorSpot,stepsRiser,type ChangeSave} from './changeover-state';
import {PUSHER} from './riser-motion';
import {ELBOW,StageWalk,ease,facingPace,standFor,walkable} from './stage-walk';
import {SITE_WALK} from '../render/pedestrian-actors';
/** Everybody on this job walks at a site walking pace and comes round like a person. What is in the hands slows them: a share of that
 * pace for each thing. `keep` is only the few centimetres it takes to stay with a riser as it swings. */
export const PACE={walk:SITE_WALK,turn:3,keep:2,load:{item:.9,lead:1,steps:.75,piece:.85,skirt:.7}} as const;
/** Where everybody but the player goes, and how. Nobody on this job walks
 * through anything solid: not the kit, not a riser on the move, not each other
 * while they stand. No rendering here, so the tests walk the real routes. */
/** The stage manager's place in the wing. */
export const MANAGER={x:7.75,z:1.75,yaw:-1.9} as const;
/** GUESS: where the act waits, out of the crowd's sight. */
export const DOOR={x:10.5,z:1.5} as const;
export const doorSpot=(q:number)=>({x:DOOR.x+(q>>1)*.75,z:DOOR.z+(q%2)*.7});
export const person=(id:string,p:PedestrianPoint):PedestrianSolid=>({id,x:p.x,z:p.z,halfX:.16,halfZ:.16});
export const STANDING:readonly PedestrianSolid[]=[person('manager',MANAGER)];
/** The riser being pushed, as something to walk round. */
export const rollingRiser=(s:ChangeSave,r:RiserPlan,p:{x:number;z:number;heading:number})=>walkable(riserSolids(r,p,r.id==='old'&&s.oldSteps==='on'));
/** Walks to a place that may itself be moving, such as beside a rolling riser,
 * round whatever is in the way, and keeps up with it from there. */
export class Follower{
 private goal:PedestrianPoint|null=null;private again=0;private route:PedestrianPoint[]=[];there=false;
 reset(){this.goal=null;this.again=0;this.route=[];this.there=false;}
 step(dt:number,me:StageWalk,to:PedestrianPoint,heading:number,solids:readonly PedestrianSolid[],pace:number=this.there?PACE.keep:me.full){
  if(!(dt>0))return;me.stop();this.again-=dt;const go=this.route[0]??to;let left=pace*dt*(this.there?1:Math.max(.35,facingPace(me.heading,Math.atan2(go.x-me.x,go.z-me.z))));const was={x:me.x,z:me.z};
  // Something has rolled up against them: they give way first.
  if(!pedestrianClear(me,solids,ELBOW)){const out=pedestrianRecovery(me,solids,pace*dt,ELBOW);if(out){me.x=out.x;me.z=out.z;}}
  if(pedestrianSegmentClear(me,to,solids,ELBOW))this.route=[to];
  else if(this.again<=0||!this.goal||Math.hypot(this.goal.x-to.x,this.goal.z-to.z)>.3){this.again=.25;this.goal={x:to.x,z:to.z};this.route=pedestrianRoute(me,to,solids,ELBOW)?.slice(1)??[];}
  while(left>1e-6&&this.route.length){
   const q=this.route[0],dx=q.x-me.x,dz=q.z-me.z,d=Math.hypot(dx,dz),go=Math.min(d,left),next=d>1e-6?{x:me.x+dx/d*go,z:me.z+dz/d*go}:q;
   if(!pedestrianSegmentClear(me,next,solids,ELBOW)){this.route=[];break;}me.x=next.x;me.z=next.z;left-=go;if(go>=d-1e-6)this.route=this.route.slice(1);else break;}
  const d=Math.hypot(to.x-me.x,to.z-me.z),gone=Math.hypot(me.x-was.x,me.z-was.z);this.there=d<.3;
  const face=!this.there&&gone>pace*dt*.2?Math.atan2(me.x-was.x,me.z-was.z):heading;me.heading=ease(me.heading,face,dt,me.turn);
 }
}
/** The second stagehand: walks beside a rolling riser, then sees to the far two brakes. */
export class SecondHand{
 readonly walk=new StageWalk({x:8.4,z:.3},PACE.walk,PACE.turn);private follow=new Follower();private wait=0;private job='';
 /** Down at a brake. */
 get kneeling(){return !this.walk.busy&&this.job.startsWith('b');}
 /** `pose` is the riser on the move, if there is one. Gives back a brake to touch now. */
 step(dt:number,s:ChangeSave,pose:{x:number;z:number;heading:number}|null,ground:readonly PedestrianSolid[]):string|null{
  const r=activeRiser(s),n=r&&s.risers[r.id],me=this.walk;
  if(r&&n?.step==='rolling'){
   const p=pose??n,all=[...ground,...rollingRiser(s,r,p)],b=r.body,places=[at(p,-(b.hx+.36),b.hz-.3),at(p,-(b.hx+.36),-b.hz+.3),at(p,-PUSHER.x-.35,-(b.hz+PUSHER.behind)),at(p,-PUSHER.x-.35,-(b.hz+PUSHER.behind+.7))],to=places.find(q=>pedestrianClear(q,all,ELBOW))??me;
   this.follow.step(dt,me,to,wrapAngle(p.heading+.5),all);this.job='';return null;}
  this.follow.reset();
  const started=!!r&&(n!.step==='braking'||n!.step==='locked'&&(!n!.brakes[0]||!n!.brakes[1])),i=started?[2,3].find(k=>n!.brakes[k]===(n!.step==='locked')):undefined,spot=r&&i!==undefined?castorSpot(r,n!,i):null,rest=r?at(n!,-(r.body.hx+.6),r.body.hz-.2):{x:8.4,z:.3},key=spot?'b'+r!.id+i+n!.step:'w'+(r?.id??'');
  if(this.job!==key){this.job=key;this.wait=.45;const stand=spot?standFor(me,{...spot,reach:1},ground):rest;if(stand)me.goTo(stand,spot??{x:0,z:0},ground);}
  me.step(dt,{x:0,z:0},ground);
  if(spot&&!me.busy&&Math.hypot(spot.x-me.x,spot.z-me.z)<1.3&&(this.wait-=dt)<=0){this.job='';return 'brake:'+r!.id+':'+i;}
  if(spot&&!me.route)this.job='';return null;
 }
}
/** One of the act: what they play, where, and the way on. The first point of the path is reached on foot. */
export type Role={part:'drums'|'keys'|'sing'|'guitar';x:number;z:number;y:number;yaw:number;path:{x:number;y:number;z:number}[]};
export function actRoles(s:ChangeSave,p:ShiftPlan):Role[]{
 const roles:Role[]=[],climb=(id:string,lx:number,lz:number,part:Role['part'])=>{
  const n=s.risers[id],r=p.risersOn.find(q=>q.id===id)!,yaw=n.heading+r.turn,top=at({x:n.x,z:n.z,heading:yaw},lx,lz),has=stepsRiser(s)?.id===id,step=has?stepsSpot(n,r):null;
  // Up the steps where there are some. GUESS: otherwise they climb on from the back.
  const foot=step?at(step,0,STEPS.out+.32):at({x:n.x,z:n.z,heading:yaw},lx,-r.body.hx-.42),lip=step?at(step,0,-STEPS.out-.15):at({x:n.x,z:n.z,heading:yaw},lx,-r.body.hx+.2);
  roles.push({part,x:top.x,z:top.z,y:DECK.h,yaw,path:[{...foot,y:0},{...lip,y:DECK.h},{...top,y:DECK.h}]});};
 for(const r of p.risersOn)r.load==='drums'?climb(r.id,0,-.62,'drums'):climb(r.id,-.3,-.34,'keys');
 for(const i of p.set){if(i.kind==='keys')roles.push({part:'keys',x:i.x,z:i.z-.5,y:0,yaw:0,path:[{x:i.x,y:0,z:i.z-.62}]});else if(i.kind==='mic'&&!(p.id===1&&i.id==='mic-a'))roles.push({part:'sing',x:i.x,z:i.z-.46,y:0,yaw:0,path:[{x:i.x,y:0,z:i.z-.52}]});else if(i.kind==='pedals'&&i.id==='gtr')roles.push({part:'guitar',x:i.x,z:i.z-.5,y:0,yaw:0,path:[{x:i.x,y:0,z:i.z-.55}]});}
 return roles.slice(0,p.on==='act2'?2:5);
}
